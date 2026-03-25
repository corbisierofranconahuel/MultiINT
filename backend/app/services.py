import ipaddress
import re
import socket
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from hashlib import md5, sha1, sha256
from io import BytesIO
from json import loads
from math import log2
from xml.etree import ElementTree

from app.schemas import IntelRequest, IntelResponse

try:
    from PIL import ExifTags, Image, ImageFilter, ImageOps, ImageStat, UnidentifiedImageError
except Exception:
    Image = None
    ImageOps = None
    ImageStat = None
    ImageFilter = None
    ExifTags = None
    UnidentifiedImageError = Exception


def _convert_gps_component(value) -> float:
    try:
        if isinstance(value, tuple) and len(value) == 2:
            return float(value[0]) / float(value[1]) if float(value[1]) else 0.0
        if hasattr(value, "numerator") and hasattr(value, "denominator"):
            denominator = float(value.denominator)
            return float(value.numerator) / denominator if denominator else 0.0
        return float(value)
    except Exception:
        return 0.0


def _extract_exif_gps(raw_exif) -> dict:
    if not raw_exif or ExifTags is None:
        return {}
    tag_names = {v: k for k, v in ExifTags.TAGS.items()}
    gps_tag_id = tag_names.get("GPSInfo")
    if gps_tag_id is None:
        return {}
    gps_info = raw_exif.get(gps_tag_id)
    if not gps_info:
        return {}
    gps_lookup = {ExifTags.GPSTAGS.get(k, k): v for k, v in gps_info.items()}
    lat = gps_lookup.get("GPSLatitude")
    lat_ref = str(gps_lookup.get("GPSLatitudeRef", "")).upper()
    lon = gps_lookup.get("GPSLongitude")
    lon_ref = str(gps_lookup.get("GPSLongitudeRef", "")).upper()
    if not lat or not lon:
        return {}
    try:
        lat_value = _convert_gps_component(lat[0]) + (_convert_gps_component(lat[1]) / 60.0) + (_convert_gps_component(lat[2]) / 3600.0)
        lon_value = _convert_gps_component(lon[0]) + (_convert_gps_component(lon[1]) / 60.0) + (_convert_gps_component(lon[2]) / 3600.0)
        if lat_ref == "S":
            lat_value *= -1
        if lon_ref == "W":
            lon_value *= -1
        return {
            "lat": round(lat_value, 6),
            "lon": round(lon_value, 6),
            "lat_ref": lat_ref or None,
            "lon_ref": lon_ref or None,
        }
    except Exception:
        return {}


def _analyze_scene_labels(image, text_line_count: int) -> tuple[list[dict], list[dict], dict]:
    labels: list[dict] = []
    cues: list[dict] = []
    metrics: dict[str, float | str | None] = {
        "brightness": None,
        "contrast_estimate": None,
        "orientation_hint": "portrait" if image.height > image.width else "landscape" if image.width > image.height else "square",
        "saturation_estimate": None,
        "edge_density": None,
    }

    try:
        grayscale = ImageOps.grayscale(image) if ImageOps is not None else image.convert("L")
        stat = ImageStat.Stat(grayscale)
        brightness = round(stat.mean[0], 2)
        contrast = round(stat.stddev[0], 2)
        metrics["brightness"] = brightness
        metrics["contrast_estimate"] = contrast
    except Exception:
        grayscale = None
        brightness = None
        contrast = None

    try:
        hsv = image.convert("HSV")
        hsv_stat = ImageStat.Stat(hsv)
        saturation = round(hsv_stat.mean[1], 2)
        metrics["saturation_estimate"] = saturation
    except Exception:
        saturation = None

    try:
        edge_img = grayscale.filter(ImageFilter.FIND_EDGES) if grayscale is not None else image.convert("L")
        edge_stat = ImageStat.Stat(edge_img)
        edge_density = round(edge_stat.mean[0], 2)
        metrics["edge_density"] = edge_density
    except Exception:
        edge_density = None

    try:
        rgb_stat = ImageStat.Stat(image.convert("RGB"))
        r_mean, g_mean, b_mean = rgb_stat.mean[:3]
    except Exception:
        r_mean = g_mean = b_mean = None

    if brightness is not None and brightness < 70:
        labels.append({"label": "night_or_low_light", "confidence": 0.72})
    elif brightness is not None and brightness > 185:
        labels.append({"label": "bright_scene", "confidence": 0.64})

    if saturation is not None and saturation > 92:
        labels.append({"label": "outdoor_or_colorful_scene", "confidence": 0.61})
    elif saturation is not None and saturation < 38:
        labels.append({"label": "document_or_screen_like", "confidence": 0.58})

    if text_line_count >= 4:
        labels.append({"label": "text_rich_content", "confidence": 0.82})
        cues.append({"label": "document_signage_or_capture", "confidence": 0.74})

    if edge_density is not None and edge_density > 42:
        cues.append({"label": "dense_edges_or_structures", "confidence": 0.57})

    if contrast is not None and contrast < 28:
        cues.append({"label": "flat_or_low_contrast_scene", "confidence": 0.51})

    if image.width >= image.height * 1.45:
        labels.append({"label": "wide_landscape_framing", "confidence": 0.56})
    elif image.height >= image.width * 1.2:
        labels.append({"label": "portrait_framing", "confidence": 0.56})

    if r_mean is not None and g_mean is not None and b_mean is not None:
        if b_mean > r_mean + 14 and b_mean > g_mean + 8:
            cues.append({"label": "sky_water_or_blue_dominance", "confidence": 0.52})
        if g_mean > r_mean + 10 and g_mean > b_mean + 10:
            cues.append({"label": "vegetation_or_green_dominance", "confidence": 0.52})
        if abs(r_mean - g_mean) < 6 and abs(g_mean - b_mean) < 6:
            cues.append({"label": "neutral_palette", "confidence": 0.45})

    if not labels:
        labels.append({"label": "generic_visual_scene", "confidence": 0.4})
    if not cues:
        cues.append({"label": "no_strong_local_object_cues", "confidence": 0.35})

    labels = sorted(labels, key=lambda item: item["confidence"], reverse=True)[:5]
    cues = sorted(cues, key=lambda item: item["confidence"], reverse=True)[:5]
    return labels, cues, metrics

try:
    import pytesseract
except Exception:
    pytesseract = None

LEGAL_GUARDRAILS = [
    "Solo fuentes abiertas o con autorizacion formal",
    "Prohibido acceso no autorizado a sistemas o cuentas",
    "Minimizacion de datos personales y privacidad por diseno",
    "Registro de auditoria para trazabilidad",
]

SOURCE_CATALOG = {
    "imint": [
        {"name": "OpenCV", "category": "toolkit", "access": "open-source", "realtime": False, "notes": "Procesamiento de imagen/video para pipelines de deteccion y analisis."},
        {"name": "Tesseract OCR", "category": "toolkit", "access": "open-source", "realtime": False, "notes": "Extraccion de texto en imagenes para inteligencia documental."},
        {"name": "YOLOv8 (Ultralytics)", "category": "model", "access": "open-source", "realtime": True, "notes": "Deteccion de objetos en flujo de video en tiempo casi real."},
    ],
    "geoint": [
        {"name": "OpenStreetMap", "category": "map-data", "access": "public", "realtime": False, "notes": "Base cartografica abierta para capas y georreferenciacion."},
        {"name": "USGS EarthExplorer", "category": "satellite-data", "access": "public", "realtime": False, "notes": "Descarga de imagery satelital e historica."},
        {"name": "NASA FIRMS", "category": "geospatial-feed", "access": "public", "realtime": True, "notes": "Alertas de focos termicos/incendios con actualizacion frecuente."},
        {"name": "NASA EONET", "category": "geospatial-feed", "access": "public", "realtime": True, "notes": "Eventos naturales globales activos desde fuentes abiertas."},
        {"name": "USGS Earthquakes GeoJSON", "category": "seismic-feed", "access": "public", "realtime": True, "notes": "Sismos recientes por hora/dia/semana/mes en formato geojson."},
    ],
    "cybint": [
        {"name": "AlienVault OTX", "category": "threat-intel", "access": "free-tier", "realtime": True, "notes": "Pulses e indicadores compartidos por comunidad defensiva."},
        {"name": "URLhaus", "category": "malicious-ioc", "access": "public", "realtime": True, "notes": "URLs maliciosas publicadas para bloqueo y monitoreo."},
        {"name": "CISA KEV Catalog", "category": "vulnerability", "access": "public", "realtime": False, "notes": "Vulnerabilidades explotadas activamente con enfoque defensivo."},
        {"name": "OpenPhish Feed", "category": "phishing-ioc", "access": "public", "realtime": True, "notes": "URLs de phishing reportadas y actualizadas en feed abierto."},
        {"name": "NVD CVE API", "category": "vulnerability", "access": "public", "realtime": True, "notes": "CVE recientes y metadatos tecnicos para priorizacion defensiva."},
        {"name": "MalwareBazaar", "category": "malware-intel", "access": "public/auth-key", "realtime": True, "notes": "Repositorio de muestras y familias de malware para defensa e investigacion autorizada."},
        {"name": "ThreatFox", "category": "ioc-intel", "access": "public/auth-key", "realtime": True, "notes": "Intercambio de IOCs asociados a malware y campanas activas."},
    ],
    "socmint": [
        {"name": "Reddit API", "category": "social-osint", "access": "public/free-tier", "realtime": True, "notes": "Analisis de conversaciones publicas conforme terminos de uso."},
        {"name": "YouTube Data API", "category": "social-osint", "access": "free-tier", "realtime": True, "notes": "Monitoreo de metadatos de videos/canales en contexto publico."},
        {"name": "Mastodon Public Instances", "category": "social-osint", "access": "public", "realtime": True, "notes": "Exploracion de publicaciones publicas en instancias abiertas."},
        {"name": "TikTok Public Web", "category": "social-osint", "access": "public", "realtime": True, "notes": "Revision manual de contenido y tendencias publicas."},
        {"name": "Google News RSS", "category": "media-monitoring", "access": "public", "realtime": True, "notes": "Cobertura agregada de medios abiertos para seguimiento narrativo."},
        {"name": "Bing News RSS", "category": "media-monitoring", "access": "public", "realtime": True, "notes": "Consulta RSS de noticias abiertas para ampliar cobertura narrativa reciente."},
    ],
    "threat_monitoring": [
        {"name": "MISP (community feeds)", "category": "threat-sharing", "access": "open-source", "realtime": True, "notes": "Intercambio estructurado de indicadores entre equipos defensivos."}
    ],
}


def _imint_summary(query: str) -> str:
    return f"IMINT listo para '{query}'. Analisis inicial: clasificacion visual, OCR y revision de metadatos como flujo base."


def _geoint_summary(query: str, query_type: str | None = None, event_type: str | None = None) -> str:
    has_decimal = bool(re.search(r"-?\d{1,3}\.\d+[, ]\s*-?\d{1,3}\.\d+", query))
    has_dms = bool(re.search(r"\d{1,3}\s*[°º]\s*\d{1,2}\s*'\s*[\d.]+\s*\"?\s*[NSEW]", query, re.IGNORECASE))
    if has_decimal or has_dms:
        focus = "con coordenadas detectadas"
    elif (query_type or "").lower() == "live":
        focus = f"live para {_event_type_label(_normalize_geoint_event_type(event_type))}"
    elif any(ch.isalpha() for ch in query):
        focus = "con referencia textual para geocodificacion"
    else:
        focus = "sin coordenadas explicitas"
    return f"GEOINT {focus} para '{query}'. Analisis inicial: georreferenciacion y contexto territorial."


def _cybint_summary(query: str, query_type: str | None = None) -> str:
    ioc_matches = re.findall(r"([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|(?:\d{1,3}\.){3}\d{1,3}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})", query)
    focus_map = {
        "ioc": "IOC y reputacion tecnica",
        "exploit": "CVE, explotacion y exposicion",
        "malware": "familias, hashes y contexto malware",
    }
    focus = focus_map.get((query_type or "").lower(), "correlacion OSINT defensiva")
    return f"CYBINT para '{query}'. Indicadores detectados: {len(ioc_matches)}. Foco: {focus}."


def _socmint_summary(query: str) -> str:
    hashtags = re.findall(r"#\w+", query)
    return f"SOCMINT para '{query}'. Etiquetas detectadas: {len(hashtags)}. Analisis narrativo inicial."


def _roadmap_summary(module: str, query: str) -> str:
    return f"{module.upper()} para '{query}' registrado. Modulo en roadmap controlado."


def _extract_entities(query: str, module: str) -> tuple[list[dict], list[dict]]:
    entities = [{"id": "q0", "label": query[:48] or "consulta", "entity_type": "query", "score": 1.0}]
    links: list[dict] = []

    for idx, tag in enumerate(re.findall(r"#\w+", query)[:5], start=1):
        eid = f"h{idx}"
        entities.append({"id": eid, "label": tag, "entity_type": "hashtag", "score": 0.72})
        links.append({"source": "q0", "target": eid, "relation": "mentions"})

    iocs = re.findall(r"([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|(?:\d{1,3}\.){3}\d{1,3}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})", query)
    for idx, ioc in enumerate(iocs[:5], start=1):
        eid = f"i{idx}"
        entities.append({"id": eid, "label": ioc, "entity_type": "ioc", "score": 0.81})
        links.append({"source": "q0", "target": eid, "relation": "observed"})

    words = [w.lower() for w in re.findall(r"[A-Za-z0-9_\-]{5,}", query) if not w.startswith("http")]
    unique_words: list[str] = []
    for w in words:
        if w not in unique_words:
            unique_words.append(w)
    for idx, kw in enumerate(unique_words[:4], start=1):
        eid = f"k{idx}"
        entities.append({"id": eid, "label": kw, "entity_type": "keyword", "score": 0.6})
        links.append({"source": "q0", "target": eid, "relation": "context"})

    if module == "geoint" and len(entities) < 3:
        entities.append({"id": "geo1", "label": "area_interes", "entity_type": "location", "score": 0.7})
        links.append({"source": "q0", "target": "geo1", "relation": "targets"})

    return entities, links


def _extract_geo_points(query: str, module: str, query_type: str | None = None) -> list[dict]:
    points: list[dict] = []
    coord_matches = re.findall(r"(-?\d{1,3}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)", query)
    for idx, match in enumerate(coord_matches[:6], start=1):
        lat = max(min(float(match[0]), 90.0), -90.0)
        lon = max(min(float(match[1]), 180.0), -180.0)
        points.append({"name": f"P{idx}", "lat": lat, "lon": lon, "confidence": 0.82})

    if not points:
        dms_lat = re.findall(r"(\d{1,2})\s*[\u00B0\u00BA]\s*(\d{1,2})\s*'\s*([\d.]+)\s*\"?\s*([NS])", query, re.IGNORECASE)
        dms_lon = re.findall(r"(\d{1,3})\s*[\u00B0\u00BA]\s*(\d{1,2})\s*'\s*([\d.]+)\s*\"?\s*([EW])", query, re.IGNORECASE)
        if dms_lat and dms_lon:
            lat_deg, lat_min, lat_sec, lat_hem = dms_lat[0]
            lon_deg, lon_min, lon_sec, lon_hem = dms_lon[0]
            lat_val = float(lat_deg) + float(lat_min) / 60.0 + float(lat_sec) / 3600.0
            lon_val = float(lon_deg) + float(lon_min) / 60.0 + float(lon_sec) / 3600.0
            if str(lat_hem).upper() == "S":
                lat_val *= -1
            if str(lon_hem).upper() == "W":
                lon_val *= -1
            points.append({
                "name": "DMS",
                "lat": max(min(lat_val, 90.0), -90.0),
                "lon": max(min(lon_val, 180.0), -180.0),
                "confidence": 0.9,
            })

    should_try_geocode = (
        module == "geoint"
        and not points
        and bool(query.strip())
        and (query_type in {None, "", "auto", "address", "place"})
    )
    if should_try_geocode:
        geocoded = _geocode_text_location(query)
        if geocoded:
            points.append(geocoded)

    return points


def _query_contains_explicit_coords(query: str) -> bool:
    has_decimal = bool(re.search(r"-?\d{1,3}\.\d+\s*[, ]\s*-?\d{1,3}\.\d+", query))
    has_dms_lat = bool(re.search(r"\d{1,2}\s*[°º]\s*\d{1,2}\s*'\s*[\d.]+\s*\"?\s*[NS]", query, re.IGNORECASE))
    has_dms_lon = bool(re.search(r"\d{1,3}\s*[°º]\s*\d{1,2}\s*'\s*[\d.]+\s*\"?\s*[EW]", query, re.IGNORECASE))
    return has_decimal or (has_dms_lat and has_dms_lon)


def _geocode_text_location(query: str) -> dict | None:
    raw_query = query.strip()
    if not raw_query:
        return None

    for candidate in _geocode_query_candidates(raw_query):
        fallback = _lookup_geoint_fallback(candidate)
        if fallback:
            return fallback
        encoded_query = urllib.parse.quote_plus(candidate)
        if not encoded_query:
            continue
        url = f"https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q={encoded_query}"
        try:
            results = _http_get_json(url)
        except Exception:
            continue
        if not isinstance(results, list) or not results:
            continue
        first = results[0]
        lat = first.get("lat")
        lon = first.get("lon")
        try:
            return {
                "name": (first.get("display_name") or candidate)[:96],
                "lat": max(min(float(lat), 90.0), -90.0),
                "lon": max(min(float(lon), 180.0), -180.0),
                "confidence": 0.88 if candidate == raw_query else 0.8,
            }
        except Exception:
            continue
    return None


def _normalize_lookup_key(value: str) -> str:
    text = unicodedata.normalize("NFKD", value or "").encode("ascii", "ignore").decode("ascii", errors="ignore")
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s,.-]", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip(" ,.-")


def _lookup_geoint_fallback(query: str) -> dict | None:
    normalized = _normalize_lookup_key(query)
    if not normalized:
        return None
    direct = GEOINT_LOCATION_FALLBACKS.get(normalized)
    if direct:
        return dict(direct)
    for key, value in GEOINT_LOCATION_FALLBACKS.items():
        if key in normalized or normalized in key:
            return dict(value)
    return None


def _geocode_query_candidates(query: str) -> list[str]:
    raw = query.strip()
    normalized = _normalize_lookup_key(raw)
    candidates: list[str] = []

    def _push(value: str) -> None:
        cleaned = re.sub(r"\s+", " ", value).strip(" ,.-")
        if cleaned and cleaned not in candidates:
            candidates.append(cleaned)

    _push(raw)
    _push(normalized)
    _push(normalized.replace(",", " "))
    _push(re.sub(r"\b\d{1,5}[a-z]?\b", " ", normalized))

    if "," in raw:
        parts = [part.strip(" ,.-") for part in raw.split(",") if part.strip(" ,.-")]
        for idx in range(len(parts)):
            _push(", ".join(parts[idx:]))

    return candidates[:6]


GEOINT_EVENT_KEYWORDS = {
    "earthquake": {"terremoto", "terremotos", "sismo", "sismos", "seismic", "earthquake", "earthquakes", "quake", "quakes", "temblor", "temblores"},
    "wildfire": {"incendio", "incendios", "wildfire", "wildfires", "fire", "fires", "forest", "forestal", "forestales", "fuego", "fuegos"},
    "volcano": {"volcan", "volcanes", "volcano", "volcanoes", "eruption", "erupcion", "erupciones", "lava"},
    "storm": {"tormenta", "tormentas", "storm", "storms", "huracan", "huracanes", "hurricane", "hurricanes", "cyclone", "cyclones", "ciclon", "ciclones", "inundacion", "inundaciones", "flood", "floods", "flooding"},
}

GEOINT_STOPWORDS = {
    "ver", "mostrar", "muestra", "busca", "buscar", "buscarme", "eventos", "evento", "live", "ultimos", "ultimo", "ultimas", "ultima",
    "dias", "dia", "de", "del", "la", "las", "el", "los", "en", "para", "con", "sobre", "near", "around", "recent", "latest", "today",
    "ayer", "hoy", "this", "that", "these", "those", "por", "and", "the",
}

GEOINT_LOCATION_FALLBACKS = {
    "jujuy": {"name": "Jujuy, Argentina", "lat": -24.1858, "lon": -65.2995, "confidence": 0.84},
    "san salvador de jujuy": {"name": "San Salvador de Jujuy, Argentina", "lat": -24.1858, "lon": -65.2995, "confidence": 0.88},
    "bernal": {"name": "Bernal, Buenos Aires, Argentina", "lat": -34.7098, "lon": -58.2805, "confidence": 0.82},
    "quilmes": {"name": "Quilmes, Buenos Aires, Argentina", "lat": -34.7206, "lon": -58.2546, "confidence": 0.8},
    "buenos aires": {"name": "Buenos Aires, Argentina", "lat": -34.6037, "lon": -58.3816, "confidence": 0.78},
    "san luis": {"name": "San Luis, Argentina", "lat": -33.295, "lon": -66.3356, "confidence": 0.74},
    "argentina": {"name": "Argentina", "lat": -38.4161, "lon": -63.6167, "confidence": 0.72},
    "chile": {"name": "Chile", "lat": -35.6751, "lon": -71.543, "confidence": 0.72},
    "peru": {"name": "Peru", "lat": -9.19, "lon": -75.0152, "confidence": 0.72},
    "bolivia": {"name": "Bolivia", "lat": -16.2902, "lon": -63.5887, "confidence": 0.72},
}


def _normalize_geoint_event_type(event_type: str | None) -> str:
    value = (event_type or "").strip().lower()
    aliases = {
        "all": "all",
        "todos": "all",
        "earthquake": "earthquake",
        "earthquakes": "earthquake",
        "quake": "earthquake",
        "sismo": "earthquake",
        "sismos": "earthquake",
        "terremoto": "earthquake",
        "terremotos": "earthquake",
        "wildfire": "wildfire",
        "wildfires": "wildfire",
        "fire": "wildfire",
        "fires": "wildfire",
        "incendio": "wildfire",
        "incendios": "wildfire",
        "volcano": "volcano",
        "volcanoes": "volcano",
        "volcan": "volcano",
        "volcanes": "volcano",
        "storm": "storm",
        "storms": "storm",
        "tormenta": "storm",
        "tormentas": "storm",
        "flood": "storm",
        "floods": "storm",
        "inundacion": "storm",
        "inundaciones": "storm",
    }
    return aliases.get(value, "all")


def _infer_geoint_event_type(query: str, requested_event_type: str | None) -> str:
    normalized = _normalize_geoint_event_type(requested_event_type)
    if normalized != "all":
        return normalized
    lowered = query.lower()
    for event_type, keywords in GEOINT_EVENT_KEYWORDS.items():
        if any(keyword in lowered for keyword in keywords):
            return event_type
    return "all"


def _extract_geoint_location_phrase(query: str) -> str | None:
    tokens = re.findall(r"[A-Za-zÀ-ÿ0-9_-]{3,}", query.lower())
    cleaned = [
        token for token in tokens
        if token not in GEOINT_STOPWORDS
        and not any(token in keywords for keywords in GEOINT_EVENT_KEYWORDS.values())
    ]
    if not cleaned:
        return None
    phrase = " ".join(cleaned[:5]).strip()
    return phrase or None


def _extract_point_like_coordinates(raw_coords) -> tuple[float, float] | None:
    if not isinstance(raw_coords, list) or not raw_coords:
        return None
    if len(raw_coords) >= 2 and isinstance(raw_coords[0], (int, float)) and isinstance(raw_coords[1], (int, float)):
        return float(raw_coords[0]), float(raw_coords[1])
    for item in raw_coords:
        nested = _extract_point_like_coordinates(item)
        if nested:
            return nested
    return None


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    from math import asin, cos, radians, sin, sqrt

    d_lat = radians(lat2 - lat1)
    d_lon = radians(lon2 - lon1)
    a = sin(d_lat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(d_lon / 2) ** 2
    return 6371.0 * 2 * asin(sqrt(a))


def _event_type_label(event_type: str) -> str:
    return {
        "earthquake": "sismo",
        "wildfire": "incendio",
        "volcano": "volcan",
        "storm": "tormenta/inundacion",
        "all": "evento",
    }.get(event_type, event_type)


def _severity_from_magnitude(magnitude: float | None) -> str:
    if magnitude is None:
        return "medium"
    if magnitude >= 6:
        return "critical"
    if magnitude >= 5:
        return "high"
    if magnitude >= 4:
        return "medium"
    return "low"


def _build_pipeline_steps(module: str) -> list[dict]:
    return [
        {"name": "Ingesta", "status": "completed", "detail": f"Consulta recibida para {module.upper()}."},
        {"name": "Normalizacion", "status": "completed", "detail": "Extraccion de indicadores y contexto."},
        {"name": "Correlacion", "status": "completed", "detail": "Relacion entre entidades, fuentes y eventos."},
        {"name": "Scoring", "status": "completed", "detail": "Priorizacion preliminar segun reglas OSINT."},
        {"name": "Reporte", "status": "completed", "detail": "Salida lista para validacion humana."},
    ]


def _http_get_json(url: str) -> dict:
    request = urllib.request.Request(url, headers={"User-Agent": "MultiINT/0.1 (+local osint analyzer)", "Accept": "application/json"})
    with urllib.request.urlopen(request, timeout=6) as response:
        return loads(response.read().decode("utf-8", errors="replace"))


def _http_get_text(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "MultiINT/0.1 (+local osint analyzer)", "Accept": "text/plain"})
    with urllib.request.urlopen(request, timeout=6) as response:
        return response.read().decode("utf-8", errors="replace")


def _http_status(url: str) -> int | None:
    try:
        request = urllib.request.Request(url, method="GET", headers={"User-Agent": "MultiINT/0.1"})
        with urllib.request.urlopen(request, timeout=5) as response:
            return response.getcode()
    except Exception as exc:
        code = getattr(exc, "code", None)
        return code if isinstance(code, int) else None


def _http_probe_page(url: str) -> tuple[int | None, str | None, str]:
    try:
        request = urllib.request.Request(
            url,
            method="GET",
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) MultiINT/0.1",
                "Accept": "text/html,application/xhtml+xml",
            },
        )
        with urllib.request.urlopen(request, timeout=6) as response:
            html = response.read(16384).decode("utf-8", errors="replace")
            return response.getcode(), response.geturl(), html
    except Exception as exc:
        code = getattr(exc, "code", None)
        return code if isinstance(code, int) else None, None, ""


def _http_post_json(url: str, payload: dict | None = None) -> dict:
    encoded = urllib.parse.urlencode(payload or {}).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=encoded,
        method="POST",
        headers={"User-Agent": "MultiINT/0.1 (+local osint analyzer)", "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded"},
    )
    with urllib.request.urlopen(request, timeout=7) as response:
        return loads(response.read().decode("utf-8", errors="replace"))


def _http_get_xml(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "MultiINT/0.1 (+local osint analyzer)", "Accept": "application/xml"})
    with urllib.request.urlopen(request, timeout=7) as response:
        return response.read().decode("utf-8", errors="replace")


def _parse_rss_items(xml_text: str, limit: int = 6) -> list[dict]:
    try:
        root = ElementTree.fromstring(xml_text)
    except Exception:
        return []
    items: list[dict] = []
    for item in root.findall(".//item")[:limit]:
        title = item.findtext("title") or "Sin titulo"
        link = item.findtext("link") or ""
        pub_date = item.findtext("pubDate") or item.findtext("date") or ""
        items.append({"title": title.strip(), "url": link.strip(), "published_at": pub_date.strip()})
    return items


def _extract_urls(text: str, limit: int = 6) -> list[str]:
    urls = re.findall(r"https?://[^\s\"'<>]+", text)
    clean: list[str] = []
    seen: set[str] = set()
    for url in urls:
        if "urlhaus.abuse.ch" in url:
            continue
        if url in seen:
            continue
        seen.add(url)
        clean.append(url)
        if len(clean) >= limit:
            break
    return clean


def _priority_label(score: float) -> str:
    if score >= 85:
        return "critical"
    if score >= 70:
        return "high"
    if score >= 50:
        return "medium"
    return "low"


def _score_finding(module: str, finding: dict, query: str = "", query_type: str | None = None) -> dict:
    haystack = " ".join(
        [
            finding.get("source", ""),
            finding.get("title", ""),
            finding.get("snippet", ""),
            query,
        ]
    ).lower()
    score = 35.0

    if module == "cybint":
        if "cisa kev" in haystack:
            score += 40
        if "urlhaus" in haystack:
            score += 28
        if "openphish" in haystack:
            score += 22
        if "malwarebazaar" in haystack:
            score += 26
        for token, points in {"exploited": 12, "phishing": 10, "threat": 8, "cve": 10, "active": 8}.items():
            if token in haystack:
                score += points
        if (query_type or "").lower() == "exploit":
            for token, points in {"exploit": 14, "rce": 14, "kev": 12, "vulnerability": 10}.items():
                if token in haystack:
                    score += points
        if (query_type or "").lower() == "malware":
            for token, points in {"rat": 12, "loader": 10, "trojan": 12, "ransomware": 16, "malware": 12}.items():
                if token in haystack:
                    score += points

    elif module == "socmint":
        hashtag_count = len(re.findall(r"#\w+", haystack))
        score += min(18, hashtag_count * 4)
        for token, points in {"viral": 8, "trend": 8, "narrativa": 10, "propaganda": 12}.items():
            if token in haystack:
                score += points
    elif module == "geoint":
        for token, points in {"earthquake": 16, "magnitud": 14, "wildfire": 14, "volcano": 16, "storm": 12, "critical": 18, "high": 12}.items():
            if token in haystack:
                score += points

    published_at = _parse_datetime(finding.get("published_at"))
    if published_at:
        age_days = max(0.0, (datetime.now(timezone.utc) - published_at).total_seconds() / 86400.0)
        score += max(0.0, 12.0 - min(age_days, 12.0))

    score = max(0.0, min(100.0, score))
    finding["priority_score"] = round(score, 1)
    finding["priority_label"] = _priority_label(score)
    return finding


def _target_findings_limit(module: str, recent_days: int) -> int:
    if recent_days <= 7:
        return 12
    if recent_days <= 30:
        return 24
    if module == "cybint":
        return 36
    return 30


def _parse_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    text = str(value).strip()
    if not text:
        return None
    try:
        # Unix timestamp (seconds/ms), admite "1700000000" y "1700000000.0"
        raw_float = float(text)
        if raw_float > 1_000_000:
            raw = int(raw_float)
            if raw > 10_000_000_000:
                raw = raw // 1000
            return datetime.fromtimestamp(raw, tz=timezone.utc)
    except Exception:
        pass
    # GDELT format, e.g. 20260306T184500Z
    if "T" in text and text.endswith("Z"):
        try:
            return datetime.strptime(text, "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
        except Exception:
            pass
    # ISO style date/date-time
    try:
        normalized = text.replace("Z", "+00:00")
        dt = datetime.fromisoformat(normalized)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        pass
    try:
        dt = parsedate_to_datetime(text)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


def _sort_and_filter_findings(
    findings: list[dict],
    module: str,
    recent_days: int,
    country: str | None,
    preferred_source: str | None,
    limit: int | None = None,
    query: str = "",
    query_type: str | None = None,
) -> tuple[list[dict], dict]:
    now = datetime.now(timezone.utc)
    min_date = now - timedelta(days=max(1, recent_days))
    country_filter = (country or "").strip().lower()
    source_filter = (preferred_source or "").strip().lower()
    target_limit = limit or _target_findings_limit(module, recent_days)

    stats = {
        "total_fetched": len(findings),
        "discarded_missing_date": 0,
        "discarded_old_date": 0,
        "discarded_source": 0,
        "discarded_country": 0,
        "returned": 0,
    }

    filtered: list[dict] = []
    for finding in findings:
        dt = _parse_datetime(finding.get("published_at"))
        # Filtro estricto de recencia: sin fecha valida no entra.
        if dt is None:
            stats["discarded_missing_date"] += 1
            continue
        if dt < min_date:
            stats["discarded_old_date"] += 1
            continue
        if source_filter and source_filter not in finding.get("source", "").lower():
            stats["discarded_source"] += 1
            continue
        if country_filter:
            haystack = " ".join(
                [
                    finding.get("title", ""),
                    finding.get("snippet", ""),
                    finding.get("url", ""),
                ]
            ).lower()
            if country_filter not in haystack:
                stats["discarded_country"] += 1
                continue
        filtered.append(_score_finding(module, finding, query=query, query_type=query_type))

    def _date_key(item: dict) -> datetime:
        dt = _parse_datetime(item.get("published_at"))
        return dt or datetime(1970, 1, 1, tzinfo=timezone.utc)

    filtered.sort(key=lambda item: (item.get("priority_score", 0.0), _date_key(item)), reverse=True)
    result = filtered[:target_limit]
    stats["returned"] = len(result)
    return result, stats


def _source_ok(source_status: dict[str, str], source_name: str) -> None:
    source_status[source_name] = "ok"


def _source_error(source_status: dict[str, str], source_name: str, warnings: list[str], reason: str) -> None:
    lowered = (reason or "").lower()
    if "403" in lowered or "401" in lowered or "blocked" in lowered or "unauthorized" in lowered:
        source_status[source_name] = "blocked"
    elif "429" in lowered or "too many requests" in lowered:
        source_status[source_name] = "rate_limited"
    elif "timed out" in lowered or "timeout" in lowered:
        source_status[source_name] = "timeout"
    else:
        source_status[source_name] = "error"
    warnings.append(f"{source_name}: {reason}")


def _balance_findings_by_source(findings: list[dict], limit: int = 12, per_source_cap: int = 4) -> list[dict]:
    grouped: dict[str, list[dict]] = {}
    for finding in findings:
        source = finding.get("source", "unknown")
        grouped.setdefault(source, [])
        if len(grouped[source]) < per_source_cap:
            grouped[source].append(finding)

    ordered_sources = sorted(grouped.keys(), key=lambda source: len(grouped[source]), reverse=True)
    balanced: list[dict] = []
    cursor = 0
    while len(balanced) < limit and ordered_sources:
        source = ordered_sources[cursor % len(ordered_sources)]
        bucket = grouped[source]
        if bucket:
            balanced.append(bucket.pop(0))
        ordered_sources = [name for name in ordered_sources if grouped[name]]
        if not ordered_sources:
            break
        cursor += 1
    return balanced[:limit]


def _build_query_variants(query: str) -> list[str]:
    raw = query.strip()
    cleaned = re.sub(r"[\[\](){}\"']", " ", raw)
    without_hash = re.sub(r"#", " ", cleaned)
    normalized = re.sub(r"\s+", " ", without_hash).strip()
    variants: list[str] = []
    for candidate in [raw, normalized]:
        if candidate and candidate not in variants:
            variants.append(candidate)
    tokens = [token for token in re.findall(r"[A-Za-z\u00C0-\u00FF0-9_.:-]{3,}", normalized) if token.lower() not in {"http", "https", "www"}]
    if tokens:
        joined = " ".join(tokens[:4])
        if joined and joined not in variants:
            variants.append(joined)
        for token in tokens[:4]:
            if token not in variants:
                variants.append(token)
    return variants[:6]


def _socmint_query_signals(query: str) -> dict:
    hashtags = re.findall(r"#\w+", query)
    mentions = re.findall(r"@\w+", query)
    urls = re.findall(r"https?://[^\s]+", query, re.IGNORECASE)
    keywords = [token for token in re.findall(r"[A-Za-zÀ-ÿ0-9_.:-]{4,}", query) if not token.startswith(("http", "www"))]
    unique_keywords: list[str] = []
    for keyword in keywords:
        lowered = keyword.lower()
        if lowered not in unique_keywords:
            unique_keywords.append(lowered)
    return {
        "hashtags": hashtags[:8],
        "mentions": mentions[:8],
        "urls": urls[:6],
        "keywords": unique_keywords[:8],
    }

def _detect_cybint_indicator(query: str, query_type: str | None = None) -> dict | None:
    lowered = query.lower()
    cve_match = re.search(r"\bCVE-\d{4}-\d{4,7}\b", query, re.IGNORECASE)
    if cve_match:
        return {"kind": "cve", "value": cve_match.group(0).upper(), "display": cve_match.group(0).upper()}

    url_match = re.search(r"https?://[^\s]+", query, re.IGNORECASE)
    if url_match:
        url_value = url_match.group(0).strip()
        parsed = urllib.parse.urlparse(url_value)
        return {"kind": "url", "value": url_value, "display": url_value, "host": parsed.netloc.lower()}

    domain_match = re.search(r"\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}\b", lowered)
    if domain_match:
        value = domain_match.group(0).lower()
        return {"kind": "domain", "value": value, "display": value, "host": value}

    ip_match = re.search(r"\b(?:\d{1,3}\.){3}\d{1,3}\b", query)
    if ip_match:
        value = ip_match.group(0)
        try:
            ip_obj = ipaddress.ip_address(value)
        except ValueError:
            ip_obj = None
        if ip_obj is not None:
            return {"kind": "ip", "value": value, "display": value}

    email_match = re.search(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}\b", query)
    if email_match:
        value = email_match.group(0).lower()
        return {"kind": "email", "value": value, "display": value, "host": value.split("@", 1)[1]}

    hash_match = re.search(r"\b[a-fA-F0-9]{32,64}\b", query)
    if hash_match:
        value = hash_match.group(0).lower()
        hash_kind = {32: "md5", 40: "sha1", 64: "sha256"}.get(len(value), "hash")
        return {"kind": hash_kind, "value": value, "display": value}

    forced = (query_type or "").lower()
    if forced in {"ioc", "malware", "exploit"}:
        return {"kind": forced, "value": query.strip(), "display": query.strip()}
    return None


def _ioc_enrichment_findings(indicator: dict) -> list[dict]:
    now = datetime.now(timezone.utc).isoformat()
    kind = indicator.get("kind", "ioc")
    value = indicator.get("display") or indicator.get("value") or "indicador"
    findings: list[dict] = []

    if kind == "ip":
        ip_obj = ipaddress.ip_address(indicator["value"])
        scope = "publica" if ip_obj.is_global else "privada/reservada"
        notes = [f"Tipo: IPv{ip_obj.version}", f"Superficie: {scope}"]
        try:
            hostname, aliases, _ = socket.gethostbyaddr(indicator["value"])
            if hostname:
                notes.append(f"Reverse DNS: {hostname}")
            if aliases:
                notes.append(f"Aliases: {', '.join(aliases[:3])}")
        except Exception:
            notes.append("Reverse DNS: sin respuesta")
        findings.append({
            "source": "Local Enrichment",
            "title": f"IOC IP {value}",
            "url": "",
            "snippet": " | ".join(notes),
            "published_at": now,
        })
    elif kind in {"domain", "email", "url"}:
        host = indicator.get("host") or indicator.get("value")
        notes = [f"Host: {host}"]
        try:
            resolved = sorted({item[4][0] for item in socket.getaddrinfo(host, None) if item and item[4]})
            if resolved:
                notes.append(f"Resolucion DNS: {', '.join(resolved[:4])}")
        except Exception:
            notes.append("Resolucion DNS: sin respuesta")
        if kind == "email":
            notes.append(f"Dominio de correo: {host}")
        if kind == "url":
            parsed = urllib.parse.urlparse(indicator["value"])
            notes.append(f"Ruta: {parsed.path or '/'}")
        findings.append({
            "source": "Local Enrichment",
            "title": f"IOC {kind.upper()} {value}",
            "url": indicator.get("value") if kind == "url" else "",
            "snippet": " | ".join(notes),
            "published_at": now,
        })
    elif kind == "cve":
        findings.append({
            "source": "Local Enrichment",
            "title": f"Indicador CVE detectado: {value}",
            "url": f"https://nvd.nist.gov/vuln/detail/{value}",
            "snippet": "Se prioriza correlacion de CISA KEV y contexto de explotacion.",
            "published_at": now,
        })
    else:
        findings.append({
            "source": "Local Enrichment",
            "title": f"Indicador detectado: {value}",
            "url": "",
            "snippet": f"Tipo estimado: {kind}. Se recomienda validacion manual y correlacion con IOCs publicos.",
            "published_at": now,
        })
    return findings


def _matches_indicator(finding: dict, indicator: dict | None) -> bool:
    if not indicator:
        return True
    haystack = ' '.join([
        finding.get('title', ''),
        finding.get('url', ''),
        finding.get('snippet', ''),
    ]).lower()
    value = str(indicator.get('value', '')).lower()
    host = str(indicator.get('host', '')).lower()
    return any(token and token in haystack for token in [value, host])


def _socmint_live_findings(
    query: str,
    recent_days: int,
    country: str | None,
    preferred_source: str | None,
) -> tuple[list[dict], dict, dict[str, str], list[str]]:
    findings: list[dict] = []
    source_status: dict[str, str] = {}
    warnings: list[str] = []

    variants = _build_query_variants(query)
    signals = _socmint_query_signals(query)
    findings.append(
        {
            "source": "Local Narrative Synthesis",
            "title": f"Lectura inicial de SOCMINT para '{query}'",
            "url": "",
            "snippet": " | ".join(
                [
                    f"Hashtags: {', '.join(signals['hashtags'])}" if signals["hashtags"] else "Hashtags: n/d",
                    f"Menciones: {', '.join(signals['mentions'])}" if signals["mentions"] else "Menciones: n/d",
                    f"Keywords: {', '.join(signals['keywords'][:4])}" if signals["keywords"] else "Keywords: n/d",
                ]
            ),
            "published_at": datetime.now(timezone.utc).isoformat(),
        }
    )

    reddit_items: list[dict] = []
    try:
        for variant in variants[:2]:
            q = urllib.parse.quote_plus(variant)
            reddit_url = f"https://www.reddit.com/search.json?q={q}&sort=new&limit=12&raw_json=1"
            reddit = _http_get_json(reddit_url)
            posts = reddit.get("data", {}).get("children", [])
            for post in posts[:12]:
                pdata = post.get("data", {})
                permalink = pdata.get("permalink", "")
                reddit_items.append(
                    {
                        "source": "Reddit",
                        "title": pdata.get("title", "Sin titulo"),
                        "url": f"https://www.reddit.com{permalink}" if permalink else "",
                        "snippet": pdata.get("selftext", "")[:220] or f"Subreddit: r/{pdata.get('subreddit', 'unknown')}",
                        "published_at": str(pdata.get("created_utc", "")) or None,
                    }
                )
        findings.extend(reddit_items)
        _source_ok(source_status, "reddit")
    except Exception as exc:
        _source_error(source_status, "reddit", warnings, str(exc))

    mastodon_items: list[dict] = []
    try:
        for variant in variants[:2]:
            q = urllib.parse.quote_plus(variant)
            mastodon_url = f"https://mastodon.social/api/v2/search?q={q}&limit=8&resolve=true"
            payload = _http_get_json(mastodon_url)
            for status in payload.get("statuses", [])[:8]:
                mastodon_items.append(
                    {
                        "source": "Mastodon",
                        "title": status.get("url", "Post publico"),
                        "url": status.get("url", ""),
                        "snippet": re.sub(r"<[^>]+>", " ", status.get("content", ""))[:220],
                        "published_at": status.get("created_at") or datetime.now(timezone.utc).isoformat(),
                    }
                )
            for hashtag in payload.get("hashtags", [])[:4]:
                tag_name = hashtag.get("name") or variant
                mastodon_items.append(
                    {
                        "source": "Mastodon",
                        "title": f"#{tag_name}",
                        "url": f"https://mastodon.social/tags/{urllib.parse.quote(tag_name)}",
                        "snippet": "Hashtag publico detectado en instancia abierta.",
                        "published_at": datetime.now(timezone.utc).isoformat(),
                    }
                )
            for account in payload.get("accounts", [])[:3]:
                profile_url = account.get("url") or ""
                mastodon_items.append(
                    {
                        "source": "Mastodon",
                        "title": account.get("display_name") or account.get("username") or "Cuenta publica",
                        "url": profile_url,
                        "snippet": f"Cuenta publica detectada: @{account.get('acct', account.get('username', 'unknown'))}",
                        "published_at": datetime.now(timezone.utc).isoformat(),
                    }
                )
        findings.extend(mastodon_items)
        _source_ok(source_status, "mastodon")
    except Exception as exc:
        _source_error(source_status, "mastodon", warnings, str(exc))

    gdelt_items: list[dict] = []
    try:
        for variant in variants[:2]:
            q = urllib.parse.quote_plus(variant)
            gdelt_url = (
                "https://api.gdeltproject.org/api/v2/doc/doc"
                f"?query={q}&mode=ArtList&maxrecords=10&sort=DateDesc&format=json"
            )
            gdelt = _http_get_json(gdelt_url)
            for art in gdelt.get("articles", [])[:10]:
                gdelt_items.append(
                    {
                        "source": art.get("sourceCommonName", "GDELT"),
                        "title": art.get("title", "Sin titulo"),
                        "url": art.get("url", ""),
                        "snippet": f"Fuente narrativa abierta. Match: {variant}",
                        "published_at": art.get("seendate"),
                    }
                )
        findings.extend(gdelt_items)
        _source_ok(source_status, "gdelt")
    except Exception as exc:
        _source_error(source_status, "gdelt", warnings, str(exc))

    news_items: list[dict] = []
    try:
        for variant in variants[:4]:
            q = urllib.parse.quote_plus(variant)
            rss_url = f"https://news.google.com/rss/search?q={q}&hl=es-419&gl=AR&ceid=AR:es-419"
            rss_text = _http_get_xml(rss_url)
            for item in _parse_rss_items(rss_text, limit=8):
                news_items.append(
                    {
                        "source": "Google News RSS",
                        "title": item.get("title", "Sin titulo"),
                        "url": item.get("url", ""),
                        "snippet": f"Cobertura publica agregada. Match: {variant}",
                        "published_at": item.get("published_at") or datetime.now(timezone.utc).isoformat(),
                    }
                )
        findings.extend(news_items)
        _source_ok(source_status, "google_news_rss")
    except Exception as exc:
        _source_error(source_status, "google_news_rss", warnings, str(exc))

    bing_news_items: list[dict] = []
    try:
        for variant in variants[:4]:
            q = urllib.parse.quote_plus(variant)
            rss_url = f"https://www.bing.com/news/search?q={q}&format=rss"
            rss_text = _http_get_xml(rss_url)
            for item in _parse_rss_items(rss_text, limit=8):
                bing_news_items.append(
                    {
                        "source": "Bing News RSS",
                        "title": item.get("title", "Sin titulo"),
                        "url": item.get("url", ""),
                        "snippet": f"Cobertura publica agregada. Match: {variant}",
                        "published_at": item.get("published_at") or datetime.now(timezone.utc).isoformat(),
                    }
                )
        findings.extend(bing_news_items)
        _source_ok(source_status, "bing_news_rss")
    except Exception as exc:
        _source_error(source_status, "bing_news_rss", warnings, str(exc))

    unique: list[dict] = []
    seen: set[tuple[str, str]] = set()
    for finding in findings:
        key = (finding.get("source", ""), finding.get("title", ""))
        if key in seen:
            continue
        seen.add(key)
        unique.append(finding)

    filtered, stats = _sort_and_filter_findings(unique, "socmint", recent_days, country, preferred_source, query=query)
    return filtered, stats, source_status, warnings


def _cybint_live_findings(
    query: str,
    query_type: str | None,
    recent_days: int,
    country: str | None,
    preferred_source: str | None,
) -> tuple[list[dict], dict, dict[str, str], list[str]]:
    findings: list[dict] = []
    source_status: dict[str, str] = {}
    warnings: list[str] = []
    indicator = _detect_cybint_indicator(query, query_type)
    if indicator:
        findings.extend(_ioc_enrichment_findings(indicator))

    should_fetch_cisa = not indicator or indicator.get("kind") == "cve" or (query_type or "").lower() == "exploit"
    if should_fetch_cisa:
        try:
            cisa = _http_get_json("https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json")
            cisa_items: list[dict] = []
            for vuln in cisa.get("vulnerabilities", [])[:200]:
                finding = {
                    "source": "CISA KEV",
                    "title": f"{vuln.get('cveID', 'CVE')} - {vuln.get('vendorProject', 'N/A')}",
                    "url": "https://www.cisa.gov/known-exploited-vulnerabilities-catalog",
                    "snippet": vuln.get("vulnerabilityName", "Vulnerabilidad explotada activamente."),
                    "published_at": vuln.get("dateAdded"),
                }
                if indicator and indicator.get("kind") == "cve" and indicator["value"].lower() not in finding["title"].lower():
                    continue
                cisa_items.append(finding)
            findings.extend(cisa_items if not indicator else cisa_items[:12])
            _source_ok(source_status, "cisa")
        except Exception as exc:
            _source_error(source_status, "cisa", warnings, str(exc))
    else:
        source_status["cisa"] = "not_relevant"

    try:
        urlhaus = _http_post_json("https://urlhaus-api.abuse.ch/v1/urls/recent/")
        matched_items: list[dict] = []
        for item in urlhaus.get("urls", [])[:60]:
            finding = {
                "source": "URLhaus",
                "title": item.get("url", "IOC URL"),
                "url": item.get("url", ""),
                "snippet": f"Status: {item.get('url_status', 'unknown')} | Threat: {item.get('threat', 'n/a')}",
                "published_at": item.get("date_added"),
            }
            if _matches_indicator(finding, indicator):
                matched_items.append(finding)
        findings.extend(matched_items if indicator else matched_items[:18])
        _source_ok(source_status, "urlhaus")
    except Exception as exc:
        _source_error(source_status, "urlhaus", warnings, str(exc))

    try:
        feed = _http_get_text("https://openphish.com/feed.txt")
        matched_items: list[dict] = []
        for line in feed.splitlines()[:120]:
            url = line.strip()
            if not url:
                continue
            finding = {
                "source": "OpenPhish",
                "title": url,
                "url": url,
                "snippet": "URL de phishing reportada en feed abierto.",
                "published_at": datetime.now(timezone.utc).isoformat(),
            }
            if _matches_indicator(finding, indicator):
                matched_items.append(finding)
        findings.extend(matched_items if indicator else matched_items[:18])
        _source_ok(source_status, "openphish")
    except Exception as exc:
        _source_error(source_status, "openphish", warnings, str(exc))

    if indicator and len(findings) <= 2:
        warnings.append(f"Sin coincidencias publicas fuertes para {indicator.get('display')}; se devolvio enriquecimiento tecnico local.")

    target_limit = _target_findings_limit("cybint", recent_days)
    filtered, stats = _sort_and_filter_findings(
        findings,
        "cybint",
        recent_days,
        country,
        preferred_source,
        limit=max(24, target_limit * 2),
        query=query,
        query_type=query_type,
    )
    if indicator:
        filtered.sort(key=lambda item: (0 if item.get("source") == "Local Enrichment" else 1, -float(item.get("priority_score", 0.0))))
        filtered = filtered[:target_limit]
        stats["returned"] = len(filtered)
        return filtered, stats, source_status, warnings
    if not preferred_source:
        filtered = _balance_findings_by_source(filtered, limit=target_limit, per_source_cap=max(4, target_limit // 3))
        stats["returned"] = len(filtered)
        return filtered, stats, source_status, warnings
    return filtered[:target_limit], stats, source_status, warnings


def _threat_widgets_data() -> dict:
    checked_at = datetime.now(timezone.utc).isoformat()
    widgets: dict = {
        "shadowserver": {
            "status": "link_only",
            "label": "Portal",
            "updated_at": checked_at,
            "items": [],
            "source_url": "https://www.shadowserver.org/statistics/",
        },
        "cisa": {
            "status": "ok",
            "label": "Online",
            "updated_at": checked_at,
            "items": [],
            "source_url": "https://www.cisa.gov/ncas",
        },
        "urlhaus": {
            "status": "ok",
            "label": "Online",
            "updated_at": checked_at,
            "items": [],
            "source_url": "https://urlhaus.abuse.ch/browse/",
        },
        "openphish": {
            "status": "ok",
            "label": "Online",
            "updated_at": checked_at,
            "items": [],
            "source_url": "https://openphish.com/",
        },
    }

    # CISA advisories RSS (best-effort; may be blocked)
    try:
        rss_text = _http_get_xml("https://www.cisa.gov/cybersecurity-advisories/alerts.xml")
        items = _parse_rss_items(rss_text, limit=6)
        widgets["cisa"]["items"] = items
        if not items:
            widgets["cisa"]["status"] = "empty"
            widgets["cisa"]["label"] = "Sin datos"
    except Exception:
        widgets["cisa"]["status"] = "error"
        widgets["cisa"]["label"] = "Fuente caida"

    # URLhaus recent URLs
    try:
        urlhaus = _http_post_json("https://urlhaus-api.abuse.ch/v1/urls/recent/")
        items = []
        for item in urlhaus.get("urls", [])[:6]:
            items.append(
                {
                    "title": item.get("url", "IOC URL"),
                    "url": item.get("url", ""),
                    "published_at": item.get("date_added"),
                }
            )
        widgets["urlhaus"]["items"] = items
        if not items:
            widgets["urlhaus"]["status"] = "empty"
            widgets["urlhaus"]["label"] = "Sin datos"
    except Exception:
        widgets["urlhaus"]["status"] = "error"
        widgets["urlhaus"]["label"] = "Fuente caida"

    if widgets["urlhaus"]["status"] in {"empty", "error"}:
        try:
            html = _http_get_text("https://urlhaus.abuse.ch/browse/")
            urls = _extract_urls(html, limit=6)
            if urls:
                widgets["urlhaus"]["items"] = [
                    {"title": url, "url": url, "published_at": ""} for url in urls
                ]
                widgets["urlhaus"]["status"] = "ok"
                widgets["urlhaus"]["label"] = "Fallback HTML"
        except Exception:
            pass

    # OpenPhish feed (best-effort)
    try:
        feed = _http_get_text("https://openphish.com/feed.txt")
        items = []
        for line in feed.splitlines()[:6]:
            url = line.strip()
            if not url:
                continue
            items.append(
                {
                    "title": url,
                    "url": url,
                    "published_at": datetime.now(timezone.utc).isoformat(),
                }
            )
        widgets["openphish"]["items"] = items
        if not items:
            widgets["openphish"]["status"] = "empty"
            widgets["openphish"]["label"] = "Sin datos"
    except Exception:
        widgets["openphish"]["status"] = "error"
        widgets["openphish"]["label"] = "Fuente caida"

    return widgets


def _geoint_live_points(
    query: str,
    recent_days: int,
    event_type: str | None = None,
) -> tuple[list[dict], list[dict], dict[str, str], list[str], dict]:
    points: list[dict] = []
    findings: list[dict] = []
    source_status: dict[str, str] = {}
    warnings: list[str] = []
    stats = {
        "total_fetched": 0,
        "discarded_missing_date": 0,
        "discarded_old_date": 0,
        "discarded_source": 0,
        "discarded_country": 0,
        "returned": 0,
    }

    effective_event_type = _infer_geoint_event_type(query, event_type)
    location_phrase = _extract_geoint_location_phrase(query)
    location_ref = _geocode_text_location(location_phrase) if location_phrase else None
    if location_phrase:
        if location_ref:
            _source_ok(source_status, "geocode")
        else:
            _source_error(source_status, "geocode", warnings, f"sin geocodificacion para '{location_phrase}'")
    elif query.strip():
        source_status["geocode"] = "not_used"

    min_date = datetime.now(timezone.utc) - timedelta(days=max(1, recent_days))
    location_radius_km = 1800.0 if location_ref else None

    if effective_event_type in {"all", "wildfire", "volcano", "storm"}:
        try:
            eonet = _http_get_json("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=60")
            events = eonet.get("events", [])[:60]
            stats["total_fetched"] += len(events)
            for event in events:
                geometries = event.get("geometry", [])
                if not geometries:
                    continue
                latest_geom = geometries[-1]
                dt = _parse_datetime(latest_geom.get("date"))
                if dt and dt < min_date:
                    stats["discarded_old_date"] += 1
                    continue
                coords = _extract_point_like_coordinates(latest_geom.get("coordinates", []))
                if not coords:
                    stats["discarded_missing_date"] += 1
                    continue
                categories = [str(item.get("title", "")).lower() for item in event.get("categories", [])]
                category_text = " ".join(categories + [str(event.get("title", "")).lower()])
                normalized_category = "storm"
                if any(word in category_text for word in ("wildfire", "fire")):
                    normalized_category = "wildfire"
                elif any(word in category_text for word in ("volcano", "volcan")):
                    normalized_category = "volcano"
                elif any(word in category_text for word in ("storm", "severe", "flood", "ice")):
                    normalized_category = "storm"
                if effective_event_type != "all" and normalized_category != effective_event_type:
                    stats["discarded_source"] += 1
                    continue
                lon, lat = coords
                distance_km = None
                if location_ref and location_radius_km is not None:
                    distance_km = _haversine_km(float(location_ref["lat"]), float(location_ref["lon"]), lat, lon)
                    if distance_km > location_radius_km:
                        stats["discarded_country"] += 1
                        continue
                source_url = ""
                if isinstance(event.get("sources"), list) and event["sources"]:
                    source_url = event["sources"][0].get("url", "")
                severity = "medium" if normalized_category in {"storm", "wildfire"} else "high" if normalized_category == "volcano" else "low"
                title = event.get("title", "evento")[:80]
                point = {
                    "name": title[:40],
                    "lat": max(min(float(lat), 90.0), -90.0),
                    "lon": max(min(float(lon), 180.0), -180.0),
                    "confidence": 0.72,
                    "source": "NASA EONET",
                    "category": normalized_category,
                    "severity": severity,
                    "url": source_url,
                    "published_at": dt.isoformat() if dt else None,
                }
                points.append(point)
                findings.append(
                    {
                        "source": "NASA EONET",
                        "title": title,
                        "url": source_url,
                        "snippet": " | ".join(
                            [
                                f"Categoria: {_event_type_label(normalized_category)}",
                                f"Area: {location_phrase or 'global'}",
                                f"Severidad: {severity}",
                                f"Distancia: {round(distance_km, 1)} km" if distance_km is not None else "",
                            ]
                        ).strip(" |"),
                        "published_at": dt.isoformat() if dt else None,
                        "severity": severity,
                    }
                )
            _source_ok(source_status, "eonet")
        except Exception as exc:
            _source_error(source_status, "eonet", warnings, str(exc))
    else:
        source_status["eonet"] = "filtered"

    if effective_event_type in {"all", "earthquake"}:
        try:
            if recent_days <= 1:
                usgs_url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson"
            elif recent_days <= 7:
                usgs_url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson"
            else:
                usgs_url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_month.geojson"

            usgs = _http_get_json(usgs_url)
            features = usgs.get("features", [])[:40]
            stats["total_fetched"] += len(features)
            for feature in features:
                geom = feature.get("geometry", {})
                coords = geom.get("coordinates", [])
                if len(coords) < 2:
                    continue
                props = feature.get("properties", {})
                ts_ms = props.get("time")
                dt = _parse_datetime(str(ts_ms)) if ts_ms else None
                if dt and dt < min_date:
                    stats["discarded_old_date"] += 1
                    continue
                lon = max(min(float(coords[0]), 180.0), -180.0)
                lat = max(min(float(coords[1]), 90.0), -90.0)
                distance_km = None
                if location_ref and location_radius_km is not None:
                    distance_km = _haversine_km(float(location_ref["lat"]), float(location_ref["lon"]), lat, lon)
                    if distance_km > location_radius_km:
                        stats["discarded_country"] += 1
                        continue
                magnitude = props.get("mag")
                severity = _severity_from_magnitude(float(magnitude)) if isinstance(magnitude, (int, float)) else "medium"
                place = props.get("place") or "localizacion no informada"
                title = (props.get("title") or "earthquake")[:80]
                point = {
                    "name": title[:40],
                    "lat": lat,
                    "lon": lon,
                    "confidence": 0.8,
                    "source": "USGS Earthquakes",
                    "category": "earthquake",
                    "severity": severity,
                    "url": props.get("url", ""),
                    "published_at": dt.isoformat() if dt else None,
                }
                points.append(point)
                findings.append(
                    {
                        "source": "USGS Earthquakes",
                        "title": title,
                        "url": props.get("url", ""),
                        "snippet": " | ".join(
                            [
                                f"Magnitud: {magnitude if magnitude is not None else 'n/d'}",
                                f"Lugar: {place}",
                                f"Severidad: {severity}",
                                f"Distancia: {round(distance_km, 1)} km" if distance_km is not None else "",
                            ]
                        ).strip(" |"),
                        "published_at": dt.isoformat() if dt else None,
                        "severity": severity,
                    }
                )
            _source_ok(source_status, "usgs")
        except Exception as exc:
            _source_error(source_status, "usgs", warnings, str(exc))
    else:
        source_status["usgs"] = "filtered"

    if location_ref and not points:
        reference_url = (
            f"https://www.openstreetmap.org/?mlat={location_ref['lat']}&mlon={location_ref['lon']}"
            f"#map=8/{location_ref['lat']}/{location_ref['lon']}"
        )
        points.append(
            {
                "name": location_ref["name"],
                "lat": float(location_ref["lat"]),
                "lon": float(location_ref["lon"]),
                "confidence": max(0.6, float(location_ref.get("confidence", 0.72))),
                "source": "Reference Area",
                "category": "reference",
                "severity": "low",
                "url": reference_url,
                "published_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        findings.append(
            {
                "source": "Reference Area",
                "title": f"Area de referencia: {location_ref['name']}",
                "url": reference_url,
                "snippet": f"Sin eventos {_event_type_label(effective_event_type)} cercanos dentro del radio operativo actual.",
                "published_at": datetime.now(timezone.utc).isoformat(),
                "severity": "low",
            }
        )

    findings = [_score_finding("geoint", item, query=query, query_type=effective_event_type) for item in findings]

    def _date_key(item: dict) -> datetime:
        dt = _parse_datetime(item.get("published_at"))
        return dt or datetime(1970, 1, 1, tzinfo=timezone.utc)

    if location_ref:
        points.sort(
            key=lambda item: _haversine_km(float(location_ref["lat"]), float(location_ref["lon"]), float(item["lat"]), float(item["lon"]))
        )
    else:
        points.sort(key=lambda item: (_date_key(item), item.get("confidence", 0.0)), reverse=True)
    findings.sort(key=lambda item: (item.get("priority_score", 0.0), _date_key(item)), reverse=True)
    points = points[:25]
    findings = findings[:25]
    stats["returned"] = len(findings)
    if not findings:
        warnings.append(f"Sin eventos {_event_type_label(effective_event_type)} activos para la consulta actual.")
    return points, findings, source_status, warnings, stats


def _build_geoint_location_findings(query: str, query_type: str | None, geo_points: list[dict]) -> list[dict]:
    findings: list[dict] = []
    published_at = datetime.now(timezone.utc).isoformat()
    mode = (query_type or "auto").lower()
    for point in geo_points[:8]:
        findings.append(
            {
                "source": "Geocoder" if mode in {"address", "place", "auto"} else "Coordinates",
                "title": point.get("name", "Ubicacion georreferenciada"),
                "url": f"https://www.openstreetmap.org/?mlat={point.get('lat')}&mlon={point.get('lon')}#map=13/{point.get('lat')}/{point.get('lon')}",
                "snippet": (
                    f"Consulta: {query} | Lat: {point.get('lat')} | Lon: {point.get('lon')} | "
                    f"Confianza: {point.get('confidence', 0.0)}"
                ),
                "published_at": published_at,
                "severity": "low",
            }
        )
    return [_score_finding("geoint", item, query=query, query_type=mode) for item in findings]


def _build_findings(
    module: str,
    query: str,
    query_type: str | None,
    recent_days: int,
    country: str | None,
    preferred_source: str | None,
) -> tuple[list[dict], dict, dict[str, str], list[str]]:
    if module == "socmint":
        return _socmint_live_findings(query, recent_days, country, preferred_source)
    if module == "cybint":
        return _cybint_live_findings(query, query_type, recent_days, country, preferred_source)
    return [], {
        "total_fetched": 0,
        "discarded_missing_date": 0,
        "discarded_old_date": 0,
        "discarded_source": 0,
        "discarded_country": 0,
        "returned": 0,
    }, {}, []


def analyze_imint_upload(content: bytes, filename: str) -> dict:
    if Image is None:
        return {
            "status": "degraded",
            "summary": "Pillow no disponible.",
            "filename": filename,
            "ocr_text": "",
            "metadata": {},
            "pipeline_steps": _build_pipeline_steps("imint"),
        }
    try:
        image = Image.open(BytesIO(content))
        image.load()
    except UnidentifiedImageError:
        return {
            "status": "error",
            "summary": "Archivo no reconocido como imagen valida.",
            "filename": filename,
            "ocr_text": "",
            "metadata": {},
            "pipeline_steps": _build_pipeline_steps("imint"),
        }
    except Exception as exc:
        return {
            "status": "error",
            "summary": f"No se pudo abrir la imagen: {exc}",
            "filename": filename,
            "ocr_text": "",
            "metadata": {},
            "pipeline_steps": _build_pipeline_steps("imint"),
        }

    metadata = {
        "format": image.format,
        "mode": image.mode,
        "width": image.width,
        "height": image.height,
        "file_size_bytes": len(content),
        "megapixels": round((image.width * image.height) / 1_000_000, 2),
        "aspect_ratio": round(image.width / image.height, 3) if image.height else None,
    }
    hashes = {
        "md5": md5(content).hexdigest(),
        "sha1": sha1(content).hexdigest(),
        "sha256": sha256(content).hexdigest(),
    }

    exif_summary: dict[str, str] = {}
    gps_data: dict[str, float | str] = {}
    try:
        raw_exif = image.getexif() if hasattr(image, "getexif") else None
        if raw_exif and ExifTags is not None:
            tag_names = {v: k for k, v in ExifTags.TAGS.items()}
            for field in ("DateTime", "Model", "Make", "GPSInfo", "Software"):
                tag_id = tag_names.get(field)
                if tag_id is None:
                    continue
                value = raw_exif.get(tag_id)
                if value:
                    exif_summary[field] = str(value)
            gps_data = _extract_exif_gps(raw_exif)
    except Exception:
        exif_summary = {}
        gps_data = {}

    ocr_text = ""
    ocr_status = "not_available" if pytesseract is None else "not_detected"
    if pytesseract is not None:
        try:
            ocr_image = image.copy()
            if max(ocr_image.width, ocr_image.height) > 2400:
                scale = 2400 / max(ocr_image.width, ocr_image.height)
                resized = (max(1, int(ocr_image.width * scale)), max(1, int(ocr_image.height * scale)))
                ocr_image = ocr_image.resize(resized)
            if ImageOps is not None:
                ocr_image = ImageOps.autocontrast(ImageOps.grayscale(ocr_image))
            else:
                ocr_image = ocr_image.convert("L")
            ocr_text = pytesseract.image_to_string(ocr_image, timeout=8)[:2000].strip()
            ocr_status = "ok" if ocr_text else "no_text_detected"
        except RuntimeError:
            ocr_status = "timeout"
        except Exception:
            ocr_status = "error"

    text_lines = [line.strip() for line in ocr_text.splitlines() if line.strip()]
    scene_labels, object_cues, analysis = _analyze_scene_labels(image, len(text_lines))
    analysis["ocr_available"] = pytesseract is not None
    analysis["ocr_timeout_sec"] = 8
    try:
        rgb = image.convert("RGB")
        rgb_stat = ImageStat.Stat(rgb)
        red_mean, green_mean, blue_mean = [round(v, 2) for v in rgb_stat.mean[:3]]
        analysis["channel_means"] = {"red": red_mean, "green": green_mean, "blue": blue_mean}
        dominant_channel = max(
            (("red", red_mean), ("green", green_mean), ("blue", blue_mean)),
            key=lambda item: item[1],
        )[0]
        analysis["dominant_channel"] = dominant_channel
    except Exception:
        analysis["channel_means"] = {}
        analysis["dominant_channel"] = None

    try:
        entropy_image = image.convert("L")
        histogram = entropy_image.histogram()
        total = sum(histogram) or 1
        entropy = 0.0
        for value in histogram:
            if value:
                probability = value / total
                entropy -= probability * (log2(probability))
        analysis["entropy_hint"] = round(float(entropy), 3)
    except Exception:
        analysis["entropy_hint"] = None

    try:
        hash_image = image.convert("L").resize((9, 8))
        pixels = list(hash_image.getdata())
        rows = [pixels[idx * 9:(idx + 1) * 9] for idx in range(8)]
        bits = "".join("1" if row[col] > row[col + 1] else "0" for row in rows for col in range(8))
        analysis["difference_hash"] = f"{int(bits, 2):016x}"
    except Exception:
        analysis["difference_hash"] = None

    analyst_notes: list[str] = []
    if gps_data:
        analyst_notes.append("La imagen contiene geolocalizacion EXIF y puede correlacionarse con GEOINT.")
    else:
        analyst_notes.append("No se detecto geolocalizacion EXIF en la muestra.")
    if text_lines:
        analyst_notes.append(f"Se detectaron {len(text_lines)} lineas OCR para validacion manual.")
    elif ocr_status in {"error", "timeout", "not_available"}:
        analyst_notes.append("OCR no concluyente; revisar instalacion de Tesseract o calidad visual.")
    if scene_labels:
        analyst_notes.append(f"Escena dominante estimada: {scene_labels[0]['label']}.")
    if analysis.get("contrast_estimate") is not None and analysis["contrast_estimate"] < 20:
        analyst_notes.append("Contraste bajo; posible perdida de detalle fino.")
    if metadata["megapixels"] and metadata["megapixels"] < 0.3:
        analyst_notes.append("Resolucion baja; limita reconocimiento fino y OCR.")

    summary_parts = [
        "Analisis IMINT completado",
        f"formato {metadata.get('format') or 'n/d'}",
        f"{metadata['width']}x{metadata['height']}",
    ]
    if exif_summary:
        summary_parts.append("EXIF parcial disponible")
    if gps_data:
        summary_parts.append("GPS EXIF detectado")
    if scene_labels:
        summary_parts.append(f"escena: {scene_labels[0]['label']}")
    summary_parts.append("OCR con texto detectado" if text_lines else f"OCR: {ocr_status}")

    return {
        "status": "accepted",
        "summary": ". ".join(summary_parts) + ".",
        "filename": filename,
        "ocr_text": ocr_text,
        "metadata": metadata,
        "hashes": hashes,
        "exif": exif_summary,
        "gps": gps_data,
        "analysis": analysis,
        "ocr_status": ocr_status,
        "text_line_count": len(text_lines),
        "detected_keywords": text_lines[:8],
        "scene_labels": scene_labels,
        "object_cues": object_cues,
        "analyst_notes": analyst_notes,
        "pipeline_steps": _build_pipeline_steps("imint"),
    }


def _safe_float_delta(a, b) -> float | None:
    try:
        return abs(float(a) - float(b))
    except Exception:
        return None


def _hamming_hex_distance(hex_a: str | None, hex_b: str | None) -> int | None:
    if not hex_a or not hex_b:
        return None
    try:
        value = int(hex_a, 16) ^ int(hex_b, 16)
        return value.bit_count()
    except Exception:
        return None


def compare_imint_uploads(primary_content: bytes, primary_name: str, secondary_content: bytes, secondary_name: str) -> dict:
    primary = analyze_imint_upload(primary_content, primary_name)
    secondary = analyze_imint_upload(secondary_content, secondary_name)

    primary_hash = ((primary.get("analysis") or {}).get("difference_hash"))
    secondary_hash = ((secondary.get("analysis") or {}).get("difference_hash"))
    hash_distance = _hamming_hex_distance(primary_hash, secondary_hash)

    width_delta = _safe_float_delta((primary.get("metadata") or {}).get("width"), (secondary.get("metadata") or {}).get("width"))
    height_delta = _safe_float_delta((primary.get("metadata") or {}).get("height"), (secondary.get("metadata") or {}).get("height"))
    brightness_delta = _safe_float_delta((primary.get("analysis") or {}).get("brightness"), (secondary.get("analysis") or {}).get("brightness"))
    contrast_delta = _safe_float_delta((primary.get("analysis") or {}).get("contrast_estimate"), (secondary.get("analysis") or {}).get("contrast_estimate"))
    saturation_delta = _safe_float_delta((primary.get("analysis") or {}).get("saturation_estimate"), (secondary.get("analysis") or {}).get("saturation_estimate"))
    entropy_delta = _safe_float_delta((primary.get("analysis") or {}).get("entropy_hint"), (secondary.get("analysis") or {}).get("entropy_hint"))

    score_components: list[float] = []
    if hash_distance is not None:
        score_components.append(max(0.0, 1 - (hash_distance / 64)))
    if brightness_delta is not None:
        score_components.append(max(0.0, 1 - min(brightness_delta, 255.0) / 255.0))
    if contrast_delta is not None:
        score_components.append(max(0.0, 1 - min(contrast_delta, 128.0) / 128.0))
    if saturation_delta is not None:
        score_components.append(max(0.0, 1 - min(saturation_delta, 255.0) / 255.0))
    if entropy_delta is not None:
        score_components.append(max(0.0, 1 - min(entropy_delta, 8.0) / 8.0))

    shared_scene_labels = sorted(
        set(item.get("label") for item in primary.get("scene_labels", []) if item.get("label"))
        & set(item.get("label") for item in secondary.get("scene_labels", []) if item.get("label"))
    )
    if shared_scene_labels:
        score_components.append(min(1.0, 0.55 + (0.1 * len(shared_scene_labels))))

    similarity_score = round(sum(score_components) / len(score_components), 3) if score_components else None

    comparison_notes: list[str] = []
    if similarity_score is not None:
        if similarity_score >= 0.9:
            comparison_notes.append("Alta similitud visual estimada entre ambas imagenes.")
        elif similarity_score >= 0.7:
            comparison_notes.append("Similitud visual media/alta; revisar contexto y metadatos.")
        else:
            comparison_notes.append("Baja similitud visual; es probable que sean escenas distintas.")
    if width_delta == 0 and height_delta == 0:
        comparison_notes.append("Resolucion identica entre ambas muestras.")
    if shared_scene_labels:
        comparison_notes.append(f"Etiquetas de escena compartidas: {', '.join(shared_scene_labels[:4])}.")
    if entropy_delta is not None and entropy_delta > 2.0:
        comparison_notes.append("La complejidad visual difiere bastante entre ambas muestras.")
    if saturation_delta is not None and saturation_delta > 35:
        comparison_notes.append("La distribucion cromatica difiere de forma marcada.")

    return {
        "status": "accepted",
        "summary": "Comparacion IMINT completada.",
        "primary": primary,
        "secondary": secondary,
        "comparison": {
            "similarity_score": similarity_score,
            "difference_hash_distance": hash_distance,
            "width_delta": width_delta,
            "height_delta": height_delta,
            "brightness_delta": brightness_delta,
            "contrast_delta": contrast_delta,
            "saturation_delta": saturation_delta,
            "entropy_delta": entropy_delta,
            "shared_scene_labels": shared_scene_labels,
            "notes": comparison_notes,
        },
        "pipeline_steps": _build_pipeline_steps("imint"),
    }


def check_social_profiles(username: str) -> dict:
    user = username.strip().lstrip("@")
    if not user:
        return {"username": "", "results": []}

    platforms = [
        {"platform": "X", "url": f"https://x.com/{user}", "negative_markers": ["this account doesn't exist", "page doesn't exist", "account suspended"]},
        {"platform": "Facebook", "url": f"https://www.facebook.com/{user}", "negative_markers": ["content isn't available right now", "page isn't available", "this page isn't available"]},
        {"platform": "Instagram", "url": f"https://www.instagram.com/{user}/", "negative_markers": ["sorry, this page isn't available", "couldn't find this account", "page isn't available"]},
        {"platform": "Threads", "url": f"https://www.threads.net/@{user}", "negative_markers": ["page isn't available", "content isn't available right now"]},
        {"platform": "TikTok", "url": f"https://www.tiktok.com/@{user}", "negative_markers": ["couldn't find this account", "page not available", "user was not found"]},
        {"platform": "GitHub", "url": f"https://github.com/{user}", "negative_markers": ["not found", "there isn't a github account"]},
        {"platform": "GitLab", "url": f"https://gitlab.com/{user}", "negative_markers": ["page not found", "the page could not be found"]},
        {"platform": "Reddit", "url": f"https://www.reddit.com/user/{user}/", "negative_markers": ["sorry, nobody on reddit goes by that name", "page not found"]},
        {"platform": "YouTube", "url": f"https://www.youtube.com/@{user}", "negative_markers": ["this page isn't available", "channel does not exist"]},
        {"platform": "Medium", "url": f"https://medium.com/@{user}", "negative_markers": ["page not found", "the page you requested was not found"]},
        {"platform": "Pinterest", "url": f"https://www.pinterest.com/{user}/", "negative_markers": ["sorry, we couldn't find that page", "page not found"]},
        {"platform": "Telegram", "url": f"https://t.me/{user}", "negative_markers": ["if you have telegram, you can contact", "preview channel", "this channel can't be displayed"]},
        {"platform": "Google Search", "url": f"https://www.google.com/search?q={urllib.parse.quote_plus(user)}", "status": "search_link"},
    ]

    results: list[dict] = []
    for config in platforms:
        platform = config["platform"]
        url = config["url"]
        if config.get("status") == "search_link":
            results.append({"platform": platform, "url": url, "status": "search_link", "http_code": None})
            continue

        code, final_url, html = _http_probe_page(url)
        status = "unknown"
        html_lower = html.lower()
        final_lower = (final_url or "").lower()
        negative_markers = [marker.lower() for marker in config.get("negative_markers", [])]

        if code == 404:
            status = "not_found"
        elif any(marker in html_lower for marker in negative_markers):
            status = "not_found"
        elif code and 200 <= code < 400:
            if any(token in final_lower for token in ["login", "signin", "accounts", "checkpoint"]):
                status = "manual_review"
            elif user.lower() not in final_lower and user.lower() not in html_lower and platform in {"Facebook", "Instagram", "Threads", "TikTok"}:
                status = "manual_review"
            else:
                status = "likely_exists"
        results.append({"platform": platform, "url": url, "status": status, "http_code": code})

    return {"username": user, "results": results}


def get_source_catalog(module: str | None = None) -> dict | list[dict]:
    return SOURCE_CATALOG.get(module, []) if module else SOURCE_CATALOG


def process_intel_request(req: IntelRequest) -> IntelResponse:
    module = req.module.lower()
    query = req.query.strip()
    query_type = (req.query_type or "auto").strip().lower()
    event_type = (req.event_type or "all").strip().lower()
    recent_days = req.recent_days or 7
    country = req.country
    preferred_source = req.source

    module_summaries = {
        "imint": _imint_summary,
        "geoint": lambda q: _geoint_summary(q, query_type, event_type),
        "cybint": lambda q: _cybint_summary(q, query_type),
        "socmint": _socmint_summary,
        "threat_monitoring": lambda q: _roadmap_summary("threat_monitoring", q),
    }

    summary = module_summaries.get(module, lambda q: _roadmap_summary(module, q))(query)

    entities, links = _extract_entities(query, module)
    geo_points = _extract_geo_points(query, module, query_type=query_type)
    geoint_findings: list[dict] = []
    geoint_source_status: dict[str, str] = {}
    geoint_warnings: list[str] = []
    geoint_filter_stats = {
        "total_fetched": 0,
        "discarded_missing_date": 0,
        "discarded_old_date": 0,
        "discarded_source": 0,
        "discarded_country": 0,
        "returned": 0,
    }
    if module == "geoint":
        explicit_query_coords = _query_contains_explicit_coords(query)
        if query_type == "live":
            live_points, geoint_findings, geoint_source_status, geoint_warnings, geoint_filter_stats = _geoint_live_points(
                query=query,
                recent_days=recent_days,
                event_type=event_type,
            )
            if live_points:
                geo_points = live_points
            findings = geoint_findings
            filter_stats = geoint_filter_stats
            source_status = geoint_source_status
            warnings = geoint_warnings
        else:
            if query_type in {"auto", "address", "place", ""} and query.strip() and not explicit_query_coords:
                if geo_points:
                    geoint_source_status.setdefault("geocode", "ok")
                else:
                    geoint_source_status.setdefault("geocode", "error")
                    geoint_warnings.append(f"geocode: sin coincidencia util para '{query}'")
            findings = _build_geoint_location_findings(query, query_type, geo_points)
            filter_stats = {
                "total_fetched": len(geo_points),
                "discarded_missing_date": 0,
                "discarded_old_date": 0,
                "discarded_source": 0,
                "discarded_country": 0,
                "returned": len(findings),
            }
            source_status = geoint_source_status
            warnings = geoint_warnings
    else:
        findings, filter_stats, source_status, warnings = _build_findings(module, query, query_type, recent_days, country, preferred_source)

    return IntelResponse(
        module=module,
        status="accepted",
        summary=summary,
        legal_guardrails=LEGAL_GUARDRAILS,
        recommended_sources=SOURCE_CATALOG.get(module, []),
        entities=entities,
        links=links,
        geo_points=geo_points,
        pipeline_steps=_build_pipeline_steps(module),
        findings=findings,
        filter_stats=filter_stats,
        source_status=source_status,
        warnings=warnings,
    )


def get_threat_widgets() -> dict:
    return _threat_widgets_data()



