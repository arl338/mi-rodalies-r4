#!/usr/bin/env python3
"""Monitor official PDF revisions; never promote an observed hash to verified."""
import hashlib
import json
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
import urllib.request
from collections import Counter
from pathlib import Path
from datetime import date, datetime
from zoneinfo import ZoneInfo
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1] / "data/reference"
OBSERVATIONS = ROOT / "pdf_review_observations.json"
REFERENCES = {
    "r1_official_timetable.json": "pdf_sha256",
    "r1_christmas_2026_timetable.json": "pdf_sha256",
    "r2_official_timetable.json": "document_sha256",
    "r4_official_timetable.json": "sha256",
    "rl3_official_timetable.json": "pdf_sha256",
    "additional_official_timetables.json": None,
    "official_regional_verified.json": None,
}
HASH = re.compile(r"[0-9a-f]{64}")
HOST = "rodalies.gencat.cat"


def check_url(url):
    parsed = urlparse(url)
    if (parsed.scheme != "https" or parsed.hostname != HOST
            or parsed.username or parsed.password or parsed.port not in (None, 443)):
        raise ValueError("Unexpected official source URL")


class OfficialRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def load_sources(root=ROOT, today=None):
    # A shared PDF can cover multiple references. A verified hash in one
    # (e.g. RL3) does NOT prove that another reference (RL4) was verified.
    today = today or datetime.now(ZoneInfo("Europe/Madrid")).date()
    today_str = today.isoformat()
    sources = {}
    def add(filename, url, expected):
        check_url(url)
        if expected is not None and (not isinstance(expected, str) or not HASH.fullmatch(expected)):
            raise ValueError(f"Invalid verified SHA-256 in {filename}")
        sources.setdefault(url, {})[filename] = expected
    for filename, field in REFERENCES.items():
        doc = json.loads((root / filename).read_text(encoding="utf8"))
        # Dated Christmas R1 PDF: once expired, the ordinary source remains
        # monitored; avoid technical failures on withdrawn seasonal links.
        # Apply the validity dates declared by the document (including R2's
        # differently named end date). Never treat retirement of a seasonal
        # URL as a technical outage or silently promote a successor.
        end = doc.get("valid_through") or doc.get("valid_until")
        start = doc.get("valid_from")
        if start is not None and end is not None:
            start_date,end_date=date.fromisoformat(start),date.fromisoformat(end)
            if start_date>end_date:
                raise ValueError(f"Invalid source validity in {filename}")
            if not start_date<=today<=end_date:
                continue
        if field:
            add(filename, doc["source"], doc[field])
        else:
            for url in set(doc["sources"].values()):
                add(filename, url, None)
        for i, seasonal in enumerate(doc.get("seasonal_sources", [])):
            if seasonal["valid_from"] <= today_str <= seasonal["valid_until"]:
                add(filename + f"#seasonal_subset_{i+1}", seasonal["source"], seasonal["pdf_sha256"])
    # Holiday aliases are monitored separately; identical bytes do not make
    # the standard URL a verified ordinary timetable. Do not monitor expired
    # temporary URLs indefinitely.
    if "2026-12-22" <= today_str <= "2027-01-06":
        prefix = "https://rodalies.gencat.cat/web/.content/01_Actualitat/2026/12_17_Reduccio_Nadal/"
        add("r4_christmas_pending", prefix+"R4_2026-a-partir-22.12.26-NADAL.pdf", None)
        add("rl3_rl4_christmas_pending", prefix+"RL3_RL4-Nadal-2026-A3-LABORABLES-FESTIVOS.pdf", None)
    return sources


def load_observations(path=OBSERVATIONS):
    doc = json.loads(path.read_text(encoding="utf8"))
    if doc.get("schema") != 1:
        raise ValueError("Invalid PDF observations schema")
    for url, entry in doc["sources"].items():
        check_url(url)
        if (not HASH.fullmatch(entry["observed_sha256"])
                or entry.get("review_status") != "pending"
                or not entry.get("review_note") or not entry.get("observed_on")):
            raise ValueError("Invalid pending PDF observation")
    return doc["sources"]


def fetch_hash_once(url):
    check_url(url)
    req = urllib.request.Request(url, headers={"User-Agent": "MiRodalies PDF audit"})
    opener = urllib.request.build_opener(OfficialRedirect)
    with opener.open(req, timeout=15) as response:
        check_url(response.geturl())
        raw = response.read(15_000_001)
    if len(raw) > 15_000_000 or not raw.startswith(b"%PDF") or b"%%EOF" not in raw[-4096:]:
        raise ValueError("Invalid, truncated or oversized PDF")
    return hashlib.sha256(raw).hexdigest()


def fetch_hash(url, fetch=fetch_hash_once, sleep=time.sleep):
    """Bound retries for transient failure/truncated responses, not changed hashes."""
    check_url(url)
    for attempt in range(3):
        try:
            actual = fetch(url)
            if not isinstance(actual,str) or not HASH.fullmatch(actual):
                raise ValueError("Invalid source fingerprint")
            return actual
        except (OSError,ValueError):
            if attempt==2:
                raise
            sleep(attempt+1)


def expiring_references(root=ROOT, today=None):
    today=today or datetime.now(ZoneInfo("Europe/Madrid")).date()
    result=[]
    for filename in REFERENCES:
        doc=json.loads((root/filename).read_text(encoding="utf8"))
        end=doc.get("valid_through") or doc.get("valid_until")
        if end:
            remaining=(date.fromisoformat(end)-today).days
            if remaining<=7:
                result.append({"reference":filename,"source":doc["source"],
                               "valid_through":end,"days_remaining":remaining,
                               "status":"EXPIRED" if remaining<0 else "EXPIRING",
                               "action":"Confirm successor on official site; never auto-approve."})
    return result


def classify(actual, refs, observation):
    pending = {name: expected for name, expected in refs.items() if expected != actual}
    if not pending:
        return "UNCHANGED", []
    if observation and actual == observation["observed_sha256"]:
        return "KNOWN_REVIEW_PENDING", sorted(pending)
    if observation:
        return "NEW_REVISION", sorted(pending)
    if any(expected and expected != actual for expected in pending.values()):
        return "NEW_REVISION", sorted(pending)
    return "NO_VERIFIED_BASELINE", sorted(pending)


def scan(sources, observations, fetch=fetch_hash):
    results = []
    for url, refs in sorted(sources.items()):
        try:
            actual = fetch(url)
            status, pending = classify(actual, refs, observations.get(url))
            row = {"url": url, "status": status, "actual_sha256": actual,
                   "verified_sha256_by_reference": refs, "pending_references": pending}
            if url in observations:
                row["last_observed_sha256"] = observations[url]["observed_sha256"]
                row["observed_on"] = observations[url].get("observed_on")
                row["review_note"] = observations[url]["review_note"]
        except (OSError, ValueError) as exc:
            row = {"url": url, "status": "UNAVAILABLE", "error": str(exc)}
        results.append(row)
    return results


def exit_status(results):
    statuses = {row["status"] for row in results}
    if "UNAVAILABLE" in statuses:
        return 1  # technical failure
    if statuses & {"NEW_REVISION", "NO_VERIFIED_BASELINE"}:
        return 2  # actionable new review, not a technical failure
    return 0  # previously documented pending reviews still visible


def report(results, output, summary=None, expiry=None):
    counts = dict(Counter(row["status"] for row in results))
    output.write_text(json.dumps({"schema": 1, "counts": counts, "sources": results, "expiry":expiry or []},
                                 ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    lines = ["## Official PDF monitoring", "",
             "Observed hashes do not validate or update the timetable.", "",
             "| PDF | Status | Pending review |", "| --- | --- | --- |"]
    for row in results:
        status = row["status"]
        name = row["url"].rsplit("/", 1)[-1]
        print(status, row["url"], row.get("actual_sha256", row.get("error", "")), flush=True)
        if status != "UNCHANGED":
            level = "error" if status == "UNAVAILABLE" else "warning"
            print(f"::{level}::{status}: {name}", flush=True)
        pending = ", ".join(row.get("pending_references", []))
        lines.append(f"| {name} | {status} | {pending} |")
    for row in expiry or []:
        message=f'{row["reference"]}: {row["status"]} {row["valid_through"]}; confirm current successor.'
        print("::warning::"+message,flush=True)
        lines.append("- "+message)
    lines.extend(["", f"Summary: {counts}", ""])
    print("PDF monitor summary:", counts, flush=True)
    if summary:
        with summary.open("a", encoding="utf8") as handle:
            handle.write("\n".join(lines))


def main():
    sources,observations=load_sources(),load_observations()
    with ThreadPoolExecutor(max_workers=4) as pool:
        results=list(pool.map(lambda url: scan({url:sources[url]},observations)[0],sorted(sources)))
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    report(results, Path("pdf-monitor-report.json"), Path(summary) if summary else None,expiring_references())
    code = exit_status(results)
    if code == 1:
        print("PDF monitor technical failure: unavailable or invalid source", file=sys.stderr)
    elif code == 2:
        print("PDF monitor new revision/baseline: review required", file=sys.stderr)
    return code


if __name__ == "__main__":
    sys.exit(main())
