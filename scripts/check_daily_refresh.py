#!/usr/bin/env python3
"""Daily GTFS refresh gate; fail closed when the published batch is stale.

This gate does not certify the completeness of all Rodalies timetables.
It only avoids rebuilding an already verified batch on the backup cron.
"""
from __future__ import annotations
import argparse
import json
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Madrid")

def batch_is_current(root: Path, today: date | None = None, pdf_snapshot=None, gtfs_sha256=None) -> tuple[bool, str]:
    today = today or datetime.now(TZ).date()
    try:
        catalog = json.loads((root / "catalog.json").read_text(encoding="utf-8"))
        if pdf_snapshot is not None:
            from pdf_validity import snapshot_hashes, fingerprint_digest
            hashes=snapshot_hashes(pdf_snapshot,today)
            if not hashes or fingerprint_digest(hashes)!=(catalog.get('pdf_validity') or {}).get('fingerprint_digest'):
                return False, "official PDF fingerprints changed or not checked for current batch"
        generated = datetime.fromisoformat(catalog["generated_at"])
        if generated.tzinfo is None or generated.astimezone(TZ).date() != today:
            return False, "catalog was not generated today (Europe/Madrid)"
        if catalog["coverage_start"] != today.isoformat():
            return False, "catalog coverage starts on a different day"
        if catalog["coverage_end"] != (today + timedelta(days=13)).isoformat():
            return False, "catalog coverage does not extend 14 days"
        if catalog.get("schema") != 2 or len(catalog.get("lines", [])) != 19:
            return False, "catalog metadata incomplete"
        batch = catalog.get("batch_id")
        if not isinstance(batch, str) or len(batch) < 12:
            return False, "batch id invalid"
        quality = catalog.get("source_quality") or {}
        if gtfs_sha256 is not None and quality.get("source_sha256") != gtfs_sha256:
            return False, "Renfe GTFS fingerprint changed since last publication"
        source = json.loads((root / "source_audit.json").read_text(encoding="utf-8"))
        if not quality.get("source_sha256") or quality["source_sha256"] != source.get("gtfs_sha256"):
            return False, "GTFS source audit does not match catalog source"
        audit = json.loads((root / "coverage_audit.json").read_text(encoding="utf-8"))
        if (audit.get("batch_id") != batch or audit.get("generated_at") != catalog["generated_at"]
                or len(audit.get("lines", [])) != 19):
            return False, "per-station audit not current"
        quality_report = json.loads((root / "quality.json").read_text(encoding="utf-8"))
        from build_quality_report import validate_quality
        validate_quality(quality_report,catalog)
        checked=datetime.fromisoformat(quality_report["checked_at"])
        if checked.tzinfo is None or checked.astimezone(TZ).date()!=today:
            return False,"quality indicators not checked today"
        # A code-triggered rebuild does the offline official comparison. The
        # scheduled run samples third-party availability once; unavailable
        # external endpoints are valid observations, not retry storms.
        comparison=json.loads((root/"schedule_comparison.json").read_text(encoding="utf-8"))
        if (comparison.get("schema")!=1 or comparison.get("batch_id")!=batch
                or comparison.get("date")!=today.isoformat() or not comparison.get("external_fetch_attempted")
                or datetime.fromisoformat(comparison["checked_at"]).astimezone(TZ).date()!=today):
            return False,"daily external timetable sample not attempted for current batch"
        realtime=json.loads((root/"realtime.json").read_text(encoding="utf-8"))
        if (realtime.get("schema")!=1 or realtime.get("batch_id")!=batch or realtime.get("fixture")
                or datetime.fromisoformat(realtime["generated_at"]).astimezone(TZ).date()!=today):
            return False,"realtime diagnostic snapshot does not match batch"
        dates = [(today + timedelta(days=i)).isoformat() for i in range(-1, 14)]
        published = sorted(p.name for p in root.glob("20??-??-??.json"))
        if published != [day + ".json" for day in dates]:
            return False, "missing, obsolete, or extra daily timetable"
        train_count = 0
        for day in dates:
            file = json.loads((root / (day + ".json")).read_text(encoding="utf-8"))
            if (file.get("schema") != 2 or file.get("day") != day
                    or file.get("batch_id") != batch
                    or not isinstance(file.get("trains"), list)):
                return False, "daily timetable from a different or invalid batch: " + day
            train_count += len(file["trains"])
        if train_count <= 0:
            return False, "daily files contain no train services"
        # Reapply the same integrity gate used before publication: batch,
        # source SHA, every train call, every line total and all daily files.
        from validate_generated import validate
        validate(root, days=14, require_pdf_policy=pdf_snapshot is not None)
        return True, "today's validated GTFS batch, source comparison and quality indicators are present"
    except (OSError, ValueError, TypeError, KeyError, AssertionError) as exc:
        return False, "cannot verify daily batch: " + str(exc)[:200]

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=Path("data/v2"))
    parser.add_argument("--mode", choices=("schedule", "force"), default="schedule")
    parser.add_argument("--github-output", type=Path)
    parser.add_argument("--pdf-snapshot", type=Path)
    parser.add_argument("--gtfs-zip",type=Path)
    args = parser.parse_args()
    snapshot=json.loads(args.pdf_snapshot.read_text()) if args.pdf_snapshot else None
    import hashlib
    gtfs_sha256=hashlib.sha256(args.gtfs_zip.read_bytes()).hexdigest() if args.gtfs_zip else None
    valid, reason = batch_is_current(args.out,pdf_snapshot=snapshot,gtfs_sha256=gtfs_sha256)
    refresh = args.mode == "force" or not valid
    message = "REFRESH" if refresh else "SKIP"
    print(f"DAILY GTFS {message}: {reason}")
    if args.github_output:
        with args.github_output.open("a", encoding="utf-8") as fp:
            fp.write("refresh=" + ("true" if refresh else "false") + "\n")
    if args.mode == "force":
        print("Manual/code change: rebuild is mandatory even when an earlier daily batch is valid.")

if __name__ == "__main__":
    main()
