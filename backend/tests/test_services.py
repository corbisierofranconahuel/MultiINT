import unittest
from datetime import datetime, timezone
from io import BytesIO
from unittest.mock import patch

from PIL import Image
from pydantic import ValidationError

from app.schemas import IntelRequest
from app.services import compare_imint_uploads, process_intel_request

try:
    from fastapi.testclient import TestClient
    from app.main import app
except Exception:
    TestClient = None
    app = None


def _image_bytes(color: tuple[int, int, int], size: tuple[int, int] = (320, 180), image_format: str = "JPEG") -> bytes:
    buf = BytesIO()
    Image.new("RGB", size, color=color).save(buf, format=image_format)
    return buf.getvalue()


class ValidationTests(unittest.TestCase):
    def test_recent_days_rejects_values_over_30(self) -> None:
        with self.assertRaises(ValidationError):
            IntelRequest(module="cybint", query="test", recent_days=31)

    def test_process_endpoint_rejects_recent_days_over_30(self) -> None:
        if TestClient is None or app is None:
            self.skipTest("fastapi test client not available in this environment")
        client = TestClient(app)
        response = client.post(
            "/api/intel/process",
            json={"module": "cybint", "query": "test", "recent_days": 31},
        )
        self.assertEqual(response.status_code, 422)


class SourceStatusTests(unittest.TestCase):
    @patch("app.services._geocode_text_location", return_value=None)
    @patch("app.services._http_get_json", return_value={"features": []})
    def test_geoint_address_query_does_not_fallback_to_fake_points(self, _json_mock, _geocode_mock) -> None:
        response = process_intel_request(
            IntelRequest(module="geoint", query="san luis 1174 bernal, buenos aires", query_type="address", recent_days=7)
        )
        self.assertEqual(response.geo_points, [])
        self.assertEqual(response.source_status.get("geocode"), "error")
        self.assertTrue(response.warnings)

    @patch("app.services._http_get_xml", return_value="")
    @patch("app.services._http_get_json")
    def test_socmint_can_return_gdelt_results_when_reddit_is_empty(self, json_mock, _xml_mock) -> None:
        recent_seen = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")

        def side_effect(url):
            if "reddit.com" in url:
                return {"data": {"children": []}}
            if "gdeltproject.org" in url:
                return {
                    "articles": [
                        {
                            "sourceCommonName": "ExampleMedia",
                            "title": "#nisman vuelve a ser tendencia",
                            "url": "https://example.org/narrativa",
                            "seendate": recent_seen,
                        }
                    ]
                }
            return {}

        json_mock.side_effect = side_effect
        response = process_intel_request(IntelRequest(module="socmint", query="#nisman", recent_days=7))
        self.assertTrue(response.findings)
        self.assertEqual(response.source_status.get("gdelt"), "ok")
        self.assertTrue(any("ExampleMedia" in (f.source or "") for f in response.findings))

    @patch("app.services._http_get_xml")
    @patch("app.services._http_get_json", return_value={"data": {"children": []}, "articles": [], "accounts": [], "statuses": [], "hashtags": []})
    def test_socmint_can_return_bing_news_rss_results(self, _json_mock, xml_mock) -> None:
        def xml_side_effect(url):
            if "bing.com/news/search" in url:
                return """<rss><channel><item><title>Bing result</title><link>https://example.org/bing</link><pubDate>Fri, 20 Mar 2026 16:20:00 GMT</pubDate></item></channel></rss>"""
            return """<rss><channel><item><title>Google result</title><link>https://example.org/google</link><pubDate>Fri, 20 Mar 2026 16:17:48 GMT</pubDate></item></channel></rss>"""

        xml_mock.side_effect = xml_side_effect
        response = process_intel_request(IntelRequest(module="socmint", query="#zambrano", recent_days=7, source="bing news rss"))
        self.assertTrue(response.findings)
        self.assertEqual(response.findings[0].source, "Bing News RSS")

    @patch("app.services._http_get_text", return_value="http://malicious.example/login\n")
    @patch("app.services._http_post_json", return_value={"urls": []})
    @patch("app.services._http_get_json", return_value={"vulnerabilities": []})
    def test_cybint_domain_query_returns_local_enrichment(self, _json_mock, _post_mock, _text_mock) -> None:
        response = process_intel_request(IntelRequest(module="cybint", query="malicious.example", recent_days=7))
        self.assertTrue(response.findings)
        self.assertEqual(response.findings[0].source, "Local Enrichment")
        self.assertIn("IOC DOMAIN", response.findings[0].title)

    @patch("app.services._http_get_text", side_effect=RuntimeError("feed down"))
    @patch("app.services._http_post_json", side_effect=RuntimeError("post down"))
    @patch("app.services._http_get_json", side_effect=RuntimeError("json down"))
    def test_cybint_returns_source_status_and_warnings(self, _json_mock, _post_mock, _text_mock) -> None:
        response = process_intel_request(IntelRequest(module="cybint", query="test", recent_days=7))
        self.assertEqual(response.source_status.get("cisa"), "error")
        self.assertEqual(response.source_status.get("urlhaus"), "error")
        self.assertEqual(response.source_status.get("openphish"), "error")
        self.assertGreaterEqual(len(response.warnings), 3)

    @patch("app.services._geocode_text_location", return_value={"name": "Jujuy", "lat": -24.1858, "lon": -65.2995, "confidence": 0.88})
    @patch("app.services._http_get_json")
    def test_geoint_live_enriches_results_and_source_status(self, json_mock, _geocode_mock) -> None:
        recent_ms = int(datetime.now(timezone.utc).timestamp() * 1000)

        def side_effect(url):
            if "eonet" in url:
                return {
                    "events": [
                        {
                            "title": "Wildfire in Patagonia",
                            "geometry": [{"date": "2026-03-18T12:00:00Z", "coordinates": [-71.0, -41.0]}],
                            "categories": [{"title": "Wildfires"}],
                            "sources": [{"url": "https://eonet.example/event"}],
                        }
                    ]
                }
            if "usgs" in url:
                return {
                    "features": [
                        {
                            "geometry": {"coordinates": [-65.30, -24.18, 10.0]},
                            "properties": {
                                "title": "M 5.4 - 10 km N of San Salvador de Jujuy",
                                "mag": 5.4,
                                "place": "Jujuy, Argentina",
                                "time": recent_ms,
                                "url": "https://usgs.example/quake",
                            },
                        }
                    ]
                }
            return {}

        json_mock.side_effect = side_effect
        response = process_intel_request(
            IntelRequest(module="geoint", query="terremotos jujuy", query_type="live", event_type="earthquake", recent_days=7)
        )
        self.assertEqual(response.source_status.get("usgs"), "ok")
        self.assertEqual(response.source_status.get("eonet"), "filtered")
        self.assertTrue(response.findings)
        self.assertTrue(any((f.source or "") == "USGS Earthquakes" for f in response.findings))
        self.assertTrue(response.geo_points)
        self.assertEqual(response.geo_points[0].category, "earthquake")


class ImintCompareTests(unittest.TestCase):
    def test_compare_imint_returns_combined_metrics(self) -> None:
        first = _image_bytes((200, 210, 220))
        second = _image_bytes((180, 120, 120))
        result = compare_imint_uploads(first, "a.jpg", second, "b.jpg")
        comparison = result["comparison"]
        self.assertEqual(result["status"], "accepted")
        self.assertIn("saturation_delta", comparison)
        self.assertIn("entropy_delta", comparison)
        self.assertIn("notes", comparison)
        self.assertIsNotNone(comparison["similarity_score"])


if __name__ == "__main__":
    unittest.main()
