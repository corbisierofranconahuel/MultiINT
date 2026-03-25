(function () {
  window.MultiIntModules = window.MultiIntModules || {};

  function createGeointMapModule() {
    let geoMap = null;
    let geoMarkers = null;
    let geoLayerControl = null;
    let miniMapsReady = false;
    let miniMaps = {};

    function activateGeoTab(tabId, ctx) {
      const { tabButtons = [], tabPanels = [] } = ctx;
      for (const btn of tabButtons) btn.classList.toggle("active", btn.dataset.tab === tabId);
      for (const panel of tabPanels) panel.classList.toggle("active", panel.dataset.tabPanel === tabId);
      if (tabId === "geo_frames") {
        ensureMiniMaps(ctx);
        setTimeout(() => {
          refreshMiniMapsSize();
          updateUSGSMiniQuakes(ctx);
        }, 200);
      }
    }

    function ensureGeoMap(ctx) {
      const { addActivity, mapEl } = ctx;
      if (!mapEl || geoMap) return;
      if (typeof L === "undefined") {
        mapEl.innerHTML = '<div class="muted">Leaflet no cargo. Revisa /static/vendor/leaflet.js.</div>';
        return;
      }
      mapEl.classList.add("map-loading");
      mapEl.style.minHeight = "520px";
      geoMap = L.map(mapEl, { zoomControl: true }).setView([-34.6037, -58.3816], 4);

      const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 19,
      }).addTo(geoMap);
      osm.on("tileerror", () => {
        addActivity?.("GEOINT: fallo al cargar tiles OSM (posible bloqueo de red).");
      });

      const esri = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Tiles &copy; Esri" }
      );

      const topo = L.tileLayer(
        "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
        { attribution: "&copy; OpenTopoMap", maxZoom: 17 }
      );

      const firms = L.tileLayer.wms("https://firms.modaps.eosdis.nasa.gov/wms/", {
        layers: "fires_modis_24",
        format: "image/png",
        transparent: true,
        attribution: "NASA FIRMS",
      });

      const baseLayers = { OSM: osm, Esri: esri, Topo: topo };
      const overlays = { "FIRMS (fires)": firms };
      geoLayerControl = L.control.layers(baseLayers, overlays, { collapsed: true }).addTo(geoMap);
      geoMarkers = L.layerGroup().addTo(geoMap);
      geoMap.whenReady(() => {
        mapEl.classList.remove("map-loading");
        mapEl.classList.add("map-ready");
      });
      setTimeout(() => geoMap?.invalidateSize(), 300);
    }

    function ensureMiniMaps(ctx) {
      const { osmMiniEl, usgsMiniEl, firmsMiniEl } = ctx;
      if (miniMapsReady || !osmMiniEl || !usgsMiniEl || !firmsMiniEl) return;
      if (typeof L === "undefined") {
        osmMiniEl.innerHTML = '<div class="muted">Leaflet no cargo.</div>';
        usgsMiniEl.innerHTML = '<div class="muted">Leaflet no cargo.</div>';
        firmsMiniEl.innerHTML = '<div class="muted">Leaflet no cargo.</div>';
        return;
      }
      osmMiniEl.classList.add("map-loading");
      usgsMiniEl.classList.add("map-loading");
      firmsMiniEl.classList.add("map-loading");

      const createOSM = () =>
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap",
          maxZoom: 19,
        });

      const createEsri = () =>
        L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          { attribution: "Tiles &copy; Esri" }
        );

      const usgsQuakes = L.layerGroup();
      const firmsLayer = L.tileLayer.wms("https://firms.modaps.eosdis.nasa.gov/wms/", {
        layers: "fires_modis_24",
        format: "image/png",
        transparent: true,
        attribution: "NASA FIRMS",
      });

      miniMaps.osm = L.map(osmMiniEl, { zoomControl: true, attributionControl: false, dragging: true, scrollWheelZoom: true }).setView([-34.6037, -58.3816], 3);
      createOSM().addTo(miniMaps.osm);

      miniMaps.usgs = L.map(usgsMiniEl, { zoomControl: true, attributionControl: false, dragging: true, scrollWheelZoom: true }).setView([0, 0], 2);
      createOSM().addTo(miniMaps.usgs);
      usgsQuakes.addTo(miniMaps.usgs);
      miniMaps.usgsQuakes = usgsQuakes;

      miniMaps.firms = L.map(firmsMiniEl, { zoomControl: true, attributionControl: false, dragging: true, scrollWheelZoom: true }).setView([0, 0], 2);
      createEsri().addTo(miniMaps.firms);
      firmsLayer.addTo(miniMaps.firms);

      miniMapsReady = true;
      osmMiniEl.classList.remove("map-loading");
      usgsMiniEl.classList.remove("map-loading");
      firmsMiniEl.classList.remove("map-loading");
      refreshMiniMapsSize();
      updateUSGSMiniQuakes(ctx);
    }

    function refreshMiniMapsSize() {
      if (!miniMapsReady) return;
      Object.values(miniMaps).forEach((mapInstance) => {
        if (mapInstance && mapInstance.invalidateSize) mapInstance.invalidateSize();
      });
    }

    function invalidateGeoMap() {
      if (geoMap) geoMap.invalidateSize();
    }

    function updateMiniMapCenters(points) {
      if (!miniMapsReady) return;
      const point = points && points.length ? points[0] : { lat: -34.6037, lon: -58.3816 };
      if (miniMaps.osm) miniMaps.osm.setView([point.lat, point.lon], 5);
      if (miniMaps.usgs) miniMaps.usgs.setView([point.lat, point.lon], 3);
      if (miniMaps.firms) miniMaps.firms.setView([point.lat, point.lon], 4);
    }

    async function updateUSGSMiniQuakes(ctx) {
      const { addActivity } = ctx;
      if (!miniMapsReady || !miniMaps.usgsQuakes) return;
      miniMaps.usgsQuakes.clearLayers();
      try {
        const resp = await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson");
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        const features = data.features || [];
        for (const f of features.slice(0, 200)) {
          const coords = f.geometry?.coordinates;
          if (!coords || coords.length < 2) continue;
          const mag = f.properties?.mag || 1;
          const marker = L.circleMarker([coords[1], coords[0]], {
            radius: Math.min(10, Math.max(3, mag + 2)),
            color: "#ff7b7b",
            weight: 1,
            fillOpacity: 0.6,
          });
          marker.addTo(miniMaps.usgsQuakes);
        }
      } catch (error) {
        addActivity?.(`GEOINT: USGS mini map no pudo actualizarse (${error.message}).`);
      }
    }

    function updateGeoMarkers(points) {
      if (!geoMap || !geoMarkers) return;
      geoMarkers.clearLayers();
      if (!points.length) {
        geoMap.setView([-34.6037, -58.3816], 4);
        return;
      }
      const markerStyle = (severity) => {
        if (severity === "critical") return { color: "#ff5d73", fillColor: "#ff5d73" };
        if (severity === "high") return { color: "#ff9a3c", fillColor: "#ff9a3c" };
        if (severity === "medium") return { color: "#ffd166", fillColor: "#ffd166" };
        return { color: "#24d4ad", fillColor: "#24d4ad" };
      };
      for (const p of points) {
        const style = markerStyle(p.severity);
        const marker = L.circleMarker([p.lat, p.lon], {
          radius: 6,
          color: style.color,
          weight: 2,
          fillColor: style.fillColor,
          fillOpacity: 0.78,
        }).addTo(geoMarkers);
        const popupParts = [
          `<strong>${p.name}</strong>`,
          `Confianza: ${Number(p.confidence || 0).toFixed(2)}`,
          p.source ? `Fuente: ${p.source}` : "",
          p.category ? `Categoria: ${p.category}` : "",
          p.severity ? `Severidad: ${p.severity}` : "",
          p.published_at ? `Fecha: ${p.published_at}` : "",
          p.url ? `<a href="${p.url}" target="_blank" rel="noopener noreferrer">Abrir fuente</a>` : "",
        ].filter(Boolean);
        marker.bindPopup(popupParts.join("<br/>"));
      }
      const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lon]));
      geoMap.fitBounds(bounds.pad(0.3));
    }

    function updateGeoFrames(points, ctx) {
      const { osmLinkEl, usgsLinkEl, firmsLinkEl } = ctx;
      const point = points && points.length ? points[0] : { lat: -34.6037, lon: -58.3816 };
      const lat = Number(point.lat).toFixed(4);
      const lon = Number(point.lon).toFixed(4);
      if (osmLinkEl) osmLinkEl.href = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=10/${lat}/${lon}`;
      if (usgsLinkEl) usgsLinkEl.href = "https://earthquake.usgs.gov/earthquakes/map/";
      if (firmsLinkEl) firmsLinkEl.href = "https://firms.modaps.eosdis.nasa.gov/map/";
    }

    return {
      activateGeoTab,
      ensureGeoMap,
      ensureMiniMaps,
      refreshMiniMapsSize,
      invalidateGeoMap,
      updateMiniMapCenters,
      updateUSGSMiniQuakes,
      updateGeoMarkers,
      updateGeoFrames,
    };
  }

  window.MultiIntModules.geointMap = createGeointMapModule();
})();
