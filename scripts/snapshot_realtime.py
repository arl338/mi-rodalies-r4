#!/usr/bin/env python3
"""Diagnostic snapshot of Renfe's publicly licensed GTFS-Realtime JSON.

The PWA cannot fetch the endpoints cross-origin (no ACAO observed).
This finite periodic snapshot is NOT a continuous feed. Clients must independently
check the upstream header and per-entity timestamp; never re-date old data.
No credentials, personal data, location tracking or requests to unknown hosts.
"""
import argparse
import concurrent.futures
import datetime
import json
import pathlib
import time
import urllib.request
from urllib.parse import urlparse

URLS = {
    "positions": "https://gtfsrt.renfe.com/vehicle_positions.json",
    "updates": "https://gtfsrt.renfe.com/trip_updates.json",
    "alerts": "https://gtfsrt.renfe.com/alerts.json",
}
LIMIT = 2 * 1024 * 1024
MAX_ENTITIES = 2500
FRESH_MAX = {"positions": 90, "updates": 180, "alerts": 180}


def epoch(v):
    if isinstance(v, bool) or not isinstance(v, (int, float, str)):
        return None
    try:
        n = float(v)
        if not n.is_integer() or n <= 0 or n >= 4_102_444_800:
            return None
        return int(n)
    except (ValueError, OverflowError):
        return None


def limited_keys(x, names):
    return {i: x[i] for i in names if i in x} if isinstance(x, dict) else {}


def descriptor(x):
    return limited_keys(x, ("tripId", "routeId", "directionId", "startDate", "startTime", "scheduleRelationship"))


def catalogue_index(data_dir):
    trips, routes, lines = set(), set(), set()
    for path in sorted(pathlib.Path(data_dir).glob("20??-??-??.json")):
        day_data = json.loads(path.read_text())
        for trip in day_data.get("trains", []):
            if trip.get("src") not in {"cer", "md"} or trip.get("mode") != "rail":
                continue
            trips.add(str(trip["id"]))
            trips.update(str(x) for x in trip.get("alternative_trip_ids", []) if x)
            if trip.get("route_id"):
                routes.add(str(trip["route_id"]))
            lines.add(trip["l"])
    if not trips or not routes:
        raise ValueError("No verified railway trips/routes in dated catalogue; cannot scope operational snapshot")
    return trips, routes, lines


def filter_payload(kind, data, index):
    trip_ids, route_ids, _ = index
    if not isinstance(data, dict) or not isinstance(data.get("header"), dict) or not isinstance(data.get("entity"), list):
        raise ValueError("invalid GTFS-RT feed schema")
    header = limited_keys(data["header"], ("gtfsRealtimeVersion", "incrementality", "timestamp"))
    stamp = epoch(header.get("timestamp"))
    if stamp is None:
        raise ValueError("missing/invalid upstream timestamp")
    if header.get("gtfsRealtimeVersion") not in ("1.0", "2.0"):
        raise ValueError("unknown GTFS-RT version")
    if header.get("incrementality", "FULL_DATASET") != "FULL_DATASET":
        raise ValueError("unsupported partial/differential feed")
    if len(data["entity"]) > MAX_ENTITIES:
        raise ValueError("too many upstream entities")
    result = []
    rejected = 0
    for entity in data["entity"]:
        if not isinstance(entity, dict) or entity.get("isDeleted"):
            rejected += 1
            continue
        entry = {"id": str(entity.get("id", ""))[:180]}
        if kind in {"positions", "updates"}:
            key = "vehicle" if kind == "positions" else "tripUpdate"
            x = entity.get(key)
            if not isinstance(x, dict):
                rejected += 1
                continue
            trip = descriptor(x.get("trip"))
            if str(trip.get("tripId", "")) not in trip_ids:
                rejected += 1
                continue
            y = {"trip": trip, **limited_keys(x, ("timestamp",))}
            if kind == "positions":
                y.update(limited_keys(x, ("stopId", "currentStatus", "currentStopSequence")))
                y["position"] = limited_keys(x.get("position"), ("latitude", "longitude"))
                # Retain train identifiers, not any unrelated vehicle telemetry.
                y["vehicle"] = limited_keys(x.get("vehicle"), ("id", "label"))
            else:
                y.update(limited_keys(x, ("delay",)))
                y["stopTimeUpdate"] = []
                stops = x.get("stopTimeUpdate", [])
                if not isinstance(stops, list) or len(stops) > 200:
                    rejected += 1
                    continue
                for st in stops:
                    if not isinstance(st, dict):
                        continue
                    a = limited_keys(st, ("stopId", "stopSequence", "scheduleRelationship"))
                    for ev in ("arrival", "departure"):
                        if ev in st:
                            a[ev] = limited_keys(st[ev], ("time", "delay", "uncertainty"))
                    y["stopTimeUpdate"].append(a)
            entry[key] = y
        else:
            x = entity.get("alert")
            if not isinstance(x, dict):
                rejected += 1
                continue
            selectors = []
            for selector in x.get("informedEntity", [])[:400]:
                if not isinstance(selector, dict):
                    continue
                trip = descriptor(selector.get("trip"))
                route = str(selector.get("routeId", ""))
                if route in route_ids or str(trip.get("tripId", "")) in trip_ids:
                    selectors.append({**limited_keys(selector, ("routeId", "stopId", "directionId")), **({"trip": trip} if trip else {})})
            if not selectors:
                rejected += 1
                continue
            y = {"informedEntity": selectors, "activePeriod": [limited_keys(p, ("start", "end")) for p in x.get("activePeriod", [])[:50]],
                 **limited_keys(x, ("cause", "effect"))}
            for field in ("descriptionText", "headerText"):
                values = x.get(field, {})
                if isinstance(values, dict):
                    y[field] = {"translation": [limited_keys(t, ("text", "language")) for t in values.get("translation", [])[:8]
                                                 if isinstance(t, dict) and isinstance(t.get("text"), str) and len(t["text"]) <= 5000]}
            entry["alert"] = y
        result.append(entry)
    return {"header": header, "entity": result}, len(data["entity"]), rejected


def fetch(kind, url, index, input_dir=None):
    observed = int(time.time())
    status = {"url": url, "status": "unavailable", "observed_at": observed, "upstream_timestamp": None,
              "entity_count": 0, "source_entity_count": 0, "out_of_scope_or_invalid": 0, "age_s_at_capture": None,
              "fresh_at_capture": False}
    try:
        if input_dir:
            raw = (pathlib.Path(input_dir) / ("renfe_" + kind + ".json")).read_bytes()
        else:
            request = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "MiRodalies/reliability-audit"})
            with urllib.request.urlopen(request, timeout=15) as response:
                final = urlparse(response.geturl())
                if final.scheme != "https" or final.hostname != "gtfsrt.renfe.com":
                    raise ValueError("unexpected upstream redirect")
                raw = response.read(LIMIT + 1)
        if len(raw) > LIMIT:
            raise ValueError("upstream response too large")
        scoped, total, rejected = filter_payload(kind, json.loads(raw), index)
        now = int(time.time())
        stamp = epoch(scoped["header"]["timestamp"])
        age = now - stamp
        status.update(status="ok", observed_at=now, upstream_timestamp=stamp, entity_count=len(scoped["entity"]),
                      source_entity_count=total, out_of_scope_or_invalid=rejected, age_s_at_capture=age,
                      fresh_at_capture=-30 <= age <= FRESH_MAX[kind], payload=scoped)
    except Exception as exc:
        # External availability problems are diagnostic, not structural errors.
        status["error"] = (type(exc).__name__ + ": " + str(exc))[:180]
    return status


def build(data_dir, output, input_dir=None):
    index = catalogue_index(data_dir)
    catalog = json.loads((pathlib.Path(data_dir) / "catalog.json").read_text())
    batch = catalog.get("batch_id")
    if not isinstance(batch, str) or not batch:
        raise ValueError("Missing catalogue batch ID")
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
        pending = {key: executor.submit(fetch, key, url, index, input_dir) for key, url in URLS.items()}
        feeds = {key: future.result() for key, future in pending.items()}
    snapshot = {"schema": 1, "source": "Renfe Data GTFS-Realtime", "license": "CC BY 4.0", "batch_id": batch,
                "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(), "generated_ts": int(time.time()),
                "diagnostic_snapshot": True, "fixture": bool(input_dir),
                "scope": "exact railway trip/route IDs in dated catalogue; freshness validated again by client",
                "feeds": feeds}
    path = pathlib.Path(output)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n")
    tmp.replace(path)
    print("Renfe GTFS-RT diagnostic:", json.dumps({k: {n: v for n, v in vals.items() if n != "payload"} for k, vals in feeds.items()}))
    return snapshot


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", default="data/v2")
    parser.add_argument("--output", default="data/v2/realtime.json")
    parser.add_argument("--input-dir", help="local fixture capture only (marked fixture; never operational)")
    opts = parser.parse_args()
    build(opts.data_dir, opts.output, opts.input_dir)
