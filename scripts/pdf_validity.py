"""Bind published PDF evidence to current fingerprints and date-specific proof.

A fingerprint only identifies a file. Even a current seasonal PDF may differ
from the actual date's planner (holiday exceptions, incomplete printed grids).
Never add a PDF-only train without exact, independently reviewed dated calls.
GTFS records themselves are never removed by this policy.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from functools import lru_cache
import hashlib
import json
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from zoneinfo import ZoneInfo
from check_pdf_changes import ROOT, HASH, check_url, fetch_hash, load_sources, load_observations, scan, expiring_references

TZ = ZoneInfo("Europe/Madrid")
HOLIDAY_START = "2026-12-22"
HOLIDAY_END = "2027-01-06"
ROOT_URL = "https://rodalies.gencat.cat/web/.content/"
PENDING_SEASONAL = {
    "R4": ROOT_URL+"01_Actualitat/2026/12_17_Reduccio_Nadal/R4_2026-a-partir-22.12.26-NADAL.pdf",
    "RL3": ROOT_URL+"01_Actualitat/2026/12_17_Reduccio_Nadal/RL3_RL4-Nadal-2026-A3-LABORABLES-FESTIVOS.pdf",
    "RL4": ROOT_URL+"01_Actualitat/2026/12_17_Reduccio_Nadal/RL3_RL4-Nadal-2026-A3-LABORABLES-FESTIVOS.pdf",
}
PROOFS = ROOT / "pdf_dated_confirmations.json"


@lru_cache(maxsize=None)
def reference(filename):
    return json.loads((ROOT / filename).read_text(encoding="utf-8"))


def capture(day, fetch=fetch_hash):
    """Fetch once per URL, preserve missing sources as unavailable."""
    sources = load_sources(today=day)
    observed = load_observations()
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda url: scan({url: sources[url]}, observed, fetch)[0],
                                sorted(sources)))
    return {"schema": 1, "date": day.isoformat(),
            "checked_at": datetime.now(TZ).isoformat(),
            "expiry":expiring_references(today=day),
            "sources": {r["url"]: {"sha256": r.get("actual_sha256"), "status": r["status"]}
                        for r in results}}


def snapshot_hashes(doc, day):
    """Reject missing, stale, malformed or differently scoped snapshots."""
    if not isinstance(doc, dict) or doc.get("schema") != 1 or doc.get("date") != str(day):
        return {}
    try:
        checked = datetime.fromisoformat(doc["checked_at"])
        if checked.tzinfo is None or checked.astimezone(TZ).date() != day:
            return {}
        sources = doc["sources"]
        if set(sources) != set(load_sources(today=day)):
            return {}
        result = {}
        for url, row in sources.items():
            if not isinstance(row,dict):
                return {}
            value = row.get("sha256")
            status = row.get("status")
            if status not in {"UNCHANGED","KNOWN_REVIEW_PENDING","NEW_REVISION","NO_VERIFIED_BASELINE","UNAVAILABLE"}:
                return {}
            if (value is None) != (status=="UNAVAILABLE"):
                return {}
            if value is not None and (not isinstance(value, str) or not HASH.fullmatch(value)):
                return {}
            result[url] = value
        return result
    except (KeyError, TypeError, ValueError, OSError):
        return {}


def fingerprint_digest(hashes):
    return hashlib.sha256(json.dumps(hashes, sort_keys=True).encode()).hexdigest()


def reviewed_source(line, day, row=None):
    """Return exact reviewed file identity and date scope, never infer from URL aliases."""
    service_date = str(day)
    seasonal = HOLIDAY_START <= service_date <= HOLIDAY_END
    if line in ("R2N", "R2S"):
        ref = reference("r2_official_timetable.json")
        return ref["source"], ref["document_sha256"], ref["valid_from"] <= service_date <= ref["valid_through"]
    if line == "R1":
        ref = reference("r1_christmas_2026_timetable.json" if seasonal else "r1_official_timetable.json")
        return ref["source"], ref["pdf_sha256"], True
    if line == "R4":
        ref = reference("r4_official_timetable.json")
        return (PENDING_SEASONAL[line], None, True) if seasonal else (ref["source"], ref["sha256"], True)
    if line == "RL3":
        ref = reference("rl3_official_timetable.json")
        return (PENDING_SEASONAL[line], None, True) if seasonal else (ref["source"], ref["pdf_sha256"], True)
    if line == "RL4" and seasonal:
        return PENDING_SEASONAL[line], None, True
    region = reference("official_regional_verified.json")
    if line == "R11" and seasonal and row and row.get("source_sha256"):
        # The four independently reviewed holiday rows only. Other rows from
        # the same file cannot inherit their validation.
        ref = region["seasonal_sources"][0]
        if (row.get("n") in {"15906","15910","15914","15918"} and
                row.get("source_url") == ref["source"] and
                row.get("source_sha256") == ref["pdf_sha256"]):
            return ref["source"], ref["pdf_sha256"], True
    if line in region["sources"]:
        return region["sources"][line], None, True
    sup = reference("additional_official_timetables.json")
    return sup["sources"].get(line), None, True


def reference_state(line, day, hashes, row=None):
    url, expected, within = reviewed_source(line, day, row)
    actual = hashes.get(url)
    if not within:
        state = "outside_validity"
    elif actual is None:
        state = "pdf_source_unavailable_or_unchecked"
    elif expected is None:
        state = "pdf_revision_pending_review"
    elif actual != expected:
        state = "pdf_fingerprint_changed"
    else:
        state = "pdf_fingerprint_verified"
    return {"state":state, "source_url":url, "reviewed_sha256":expected,
            "observed_sha256":actual}


def load_confirmations(path=PROOFS):
    """A later human review may approve a single full printed row on one date.
    A URL/date/endpoint alone or a shared document hash is NOT such evidence.
    """
    doc = json.loads(Path(path).read_text(encoding="utf-8"))
    if doc.get("schema") != 1 or not isinstance(doc.get("entries"), list):
        raise ValueError("Invalid date-specific PDF proof ledger")
    result = {}
    for entry in doc["entries"]:
        day = date.fromisoformat(entry["date"])
        key = (str(day),entry["line"],entry["id"])
        calls = entry["calls"]
        check_url(entry["source_url"])
        planner = urlparse(entry["planner_url"])
        query = parse_qs(planner.query)
        if (key in result or not HASH.fullmatch(entry["sha256"]) or
            not isinstance(calls,list) or len(calls)<2 or
            not all(isinstance(s,list) and len(s)==3 and isinstance(s[0],str)
                    and type(s[1]) is int and type(s[2]) is int for s in calls) or
            planner.scheme!="https" or planner.hostname!="rodalies.gencat.cat"
            or planner.path.rstrip("/") not in ("/ca/horaris","/es/horarios")
            or query.get("dataViatge")!=[str(day)]
            or query.get("origen")!=[calls[0][0]] or query.get("desti")!=[calls[-1][0]]
            or not entry.get("review_note")):
            raise ValueError("Invalid dated full-call evidence")
        result[key] = entry
    return result


def decide_pdf(train, day, hashes, confirmations):
    """Gate only PDF-created rows, not original GTFS calls or identity joins."""
    meta = reference_state(train["l"], day, hashes, train)
    proof = confirmations.get((str(day),train["l"],train["id"]))
    # The source of a materialized row MUST actually be the reviewed document.
    # A newly observed holiday PDF sharing a generic URL does not verify its
    # old extracted rows. Even a dated current PDF needs full planner review.
    if (meta["state"] == "pdf_fingerprint_verified" and proof and
            proof["source_url"] == meta["source_url"] and
            proof["sha256"] == meta["observed_sha256"] and
            proof["calls"] == train["s"]):
        train["pdf_date_proof"] = {"date":str(day), "source_url":proof["source_url"],
              "sha256":proof["sha256"], "planner_url":proof["planner_url"]}
        return None
    return {**meta, "reason":("pdf_requires_date_corroboration" if meta["state"]=="pdf_fingerprint_verified" else meta["state"]),
            "source":train["src"],"line":train["l"],"id":train["id"],"day":str(day),
            "calls":train["s"]}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out",type=Path,required=True)
    parser.add_argument("--date",type=date.fromisoformat,required=True)
    args = parser.parse_args()
    if args.date != datetime.now(TZ).date():
        raise SystemExit("Cannot claim a current fingerprint for another Madrid date")
    out = capture(args.date)
    args.out.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
    print("PDF snapshot:", len(out["sources"]), "sources,",
          sum(row["sha256"] is not None for row in out["sources"].values()), "available")

if __name__=="__main__":
    main()
