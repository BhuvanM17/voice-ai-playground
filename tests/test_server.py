import unittest
from fastapi.testclient import TestClient
from unittest.mock import patch
from server import app, clean_fields

class ServerTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
    @patch("server.settings", return_value=(None,None))
    def test_local_health_and_extraction(self, _):
        self.assertEqual(self.client.get("/api/health").json(), {"mode":"local"})
        self.assertEqual(self.client.post("/api/extract", json={"agent":"sales","message":"Ravi"}).json(), {"mode":"local","fields":{}})
    def test_field_allowlist(self):
        self.assertEqual(clean_fields("sales", {"name":" Ravi ", "secret":"bad","team":14}), {"name":"Ravi"})
    def test_page_and_assets(self):
        for path in ["/","/app.js","/engine.js","/styles.css","/voice.js"]:
            self.assertEqual(self.client.get(path).status_code,200)
    def test_invalid_request(self):
        self.assertEqual(self.client.post("/api/extract", json={"agent":"other","message":"test"}).status_code,422)
