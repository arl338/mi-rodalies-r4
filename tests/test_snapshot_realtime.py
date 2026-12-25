import importlib.util
import json
import pathlib
import tempfile
import unittest

P = pathlib.Path(__file__).resolve().parents[1] / "scripts" / "snapshot_realtime.py"
SPEC = importlib.util.spec_from_file_location("snapshot_realtime", P)
M = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)


class SnapshotRealtimeTests(unittest.TestCase):
    def setUp(self):
        self.trip = "5158V77558R4"
        self.route = "51T0042R4"
        self.index = ({self.trip}, {self.route}, {"R4"})
        self.header = {"gtfsRealtimeVersion": "2.0", "timestamp": 1798222343}

    def payload(self, entities):
        return {"header": self.header, "entity": entities}

    def test_positions_scoped_preserve_upstream_time_and_drop_fields(self):
        pos = {"id": "p", "vehicle": {"trip": {"tripId": self.trip}, "timestamp": 1798222339,
                                     "stopId": "78710", "position": {"latitude": 41.5, "longitude": 2, "speed": 20},
                                     "vehicle": {"id": "77558", "some_unneeded_field": "ignored"}}}
        wrong = {"id": "bad", "vehicle": {"trip": {"tripId": "foreign"}}}
        data, total, rejected = M.filter_payload("positions", self.payload([pos, wrong]), self.index)
        self.assertEqual((total, rejected, len(data["entity"])), (2, 1, 1))
        self.assertEqual(data["header"]["timestamp"], self.header["timestamp"])
        item = data["entity"][0]["vehicle"]
        self.assertEqual(item["timestamp"], 1798222339)
        self.assertEqual(item["position"], {"latitude": 41.5, "longitude": 2})
        self.assertEqual(item["vehicle"], {"id": "77558"})

    def test_differential_and_bad_timestamp_fail(self):
        with self.assertRaises(ValueError):
            M.filter_payload("positions", {"header": {**self.header, "incrementality": "DIFFERENTIAL"}, "entity": []}, self.index)
        with self.assertRaises(ValueError):
            M.filter_payload("updates", {"header": {**self.header, "timestamp": "bad"}, "entity": []}, self.index)

    def test_alert_selector_and_update_identity(self):
        alert = {"id": "a", "alert": {"informedEntity": [{"routeId": self.route}, {"routeId": "foreign"}],
                                      "activePeriod": [{"start": 1798222340}],
                                      "descriptionText": {"translation": [{"language": "es", "text": "Aviso R4"}]}}}
        data, _, _ = M.filter_payload("alerts", self.payload([alert]), self.index)
        self.assertEqual(data["entity"][0]["alert"]["informedEntity"], [{"routeId": self.route}])
        update = {"id": "cancel", "tripUpdate": {"trip": {"tripId": self.trip, "scheduleRelationship": "CANCELED"}}}
        data, _, _ = M.filter_payload("updates", self.payload([update]), self.index)
        self.assertEqual(data["entity"][0]["tripUpdate"]["trip"]["scheduleRelationship"], "CANCELED")

    def test_build_fixture_status_and_catalog_batch(self):
        with tempfile.TemporaryDirectory() as td:
            base = pathlib.Path(td)
            data = base / "static"; data.mkdir()
            inputs = base / "inputs"; inputs.mkdir()
            (data / "catalog.json").write_text(json.dumps({"batch_id": "batch1"}))
            (data / "2026-12-25.json").write_text(json.dumps({"trains": [
                {"id": self.trip, "route_id": self.route, "mode": "rail", "src": "cer", "l": "R4"},
                {"id": "bus", "route_id": "bus-route", "mode": "bus", "src": "cer", "l": "R3"}]}))
            self.assertEqual(M.catalogue_index(data), self.index)
            for name in ("positions", "updates"):
                (inputs / ("renfe_" + name + ".json")).write_text(json.dumps(self.payload([])))
            output = base / "published" / "realtime.json"
            snapshot = M.build(data, output, inputs)
            self.assertEqual(snapshot["batch_id"], "batch1")
            self.assertTrue(snapshot["fixture"])
            self.assertEqual(snapshot["feeds"]["positions"]["status"], "ok")
            self.assertFalse(snapshot["feeds"]["positions"]["fresh_at_capture"])
            self.assertEqual(snapshot["feeds"]["alerts"]["status"], "unavailable")
            self.assertEqual(json.loads(output.read_text()), snapshot)


if __name__ == "__main__":
    unittest.main()
