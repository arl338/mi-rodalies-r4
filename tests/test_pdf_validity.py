import copy
import json
import sys
import unittest
from tempfile import TemporaryDirectory
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from pdf_validity import (reference_state, reviewed_source, decide_pdf, snapshot_hashes,
                          fingerprint_digest, load_confirmations, capture, PENDING_SEASONAL)
from check_pdf_changes import load_sources, load_observations, classify, exit_status
from official_r1 import CHRISTMAS_SOURCE, CHRISTMAS_SHA256
from official_r4 import SOURCE as R4_SOURCE, load_reference as load_r4
from official_regional import CHRISTMAS_R11_SOURCE, CHRISTMAS_R11_SHA256
from official_r2 import load_reference as load_r2
from compare_schedule_sources import official_rows
from check_daily_refresh import batch_is_current

DAY=date(2026,12,29)
TZ=ZoneInfo("Europe/Madrid")
HOLIDAY_R4="c96338e1c88dfedd46a7f3764bff709a22c237bcaad0e8938d8e52cbe73dd1c3"
def snapshot():
    return {"schema":1,"date":str(DAY),"checked_at":datetime(2026,12,29,12,tzinfo=TZ).isoformat(),
            "sources":{url:{"sha256":"a"*64,"status":"UNCHANGED"} for url in load_sources(today=DAY)}}
def train(line="R1"):
    return {"l":line,"src":"official-r1-pdf" if line=="R1" else "official-r4-pdf",
            "id":"reviewed-"+str(DAY),"s":[["72305" if line=="R1" else "78600",1798559880,1798559880],["79600" if line=="R1" else "78604",1798560420,1798560420]]}

class PdfValidity(unittest.TestCase):
    def test_exact_snapshot_and_date_scope(self):
        doc=snapshot()
        result=snapshot_hashes(doc,DAY)
        self.assertEqual(len(result),15)
        self.assertNotEqual(fingerprint_digest(result),fingerprint_digest({}))
        self.assertEqual(snapshot_hashes(doc,date(2026,12,30)),{})
        stale=copy.deepcopy(doc);stale["checked_at"]="2026-12-28T23:59:59+01:00"
        self.assertEqual(snapshot_hashes(stale,DAY),{})
        missing=copy.deepcopy(doc);missing["sources"].pop(next(iter(missing["sources"])))
        self.assertEqual(snapshot_hashes(missing,DAY),{})
        invalid=copy.deepcopy(doc);invalid["sources"][next(iter(invalid["sources"]))]["sha256"]="invalid"
        self.assertEqual(snapshot_hashes(invalid,DAY),{})
        inconsistent=copy.deepcopy(doc)
        row=next(iter(inconsistent["sources"].values()))
        row["status"]="UNAVAILABLE"
        self.assertEqual(snapshot_hashes(inconsistent,DAY),{})
        row["sha256"]=None
        self.assertEqual(len(snapshot_hashes(inconsistent,DAY)),15)
        row["status"]="UNCHANGED"
        self.assertEqual(snapshot_hashes(inconsistent,DAY),{})

    def test_secondary_daily_run_checks_pdf_changes_before_skipping(self):
        doc=snapshot()
        hashes=snapshot_hashes(doc,DAY)
        with TemporaryDirectory() as tmp:
            root=Path(tmp)
            (root/"catalog.json").write_text(json.dumps({"pdf_validity":{"fingerprint_digest":fingerprint_digest(hashes)}}))
            changed=copy.deepcopy(doc)
            url=next(iter(changed["sources"]))
            changed["sources"][url]["sha256"]="b"*64
            valid,reason=batch_is_current(root,DAY,changed)
            self.assertFalse(valid)
            self.assertIn("fingerprints changed",reason)
    def test_christmas_alias_never_validates_old_r4_or_after_window(self):
        normal=load_r4()["sha256"]
        self.assertEqual(reference_state("R4",DAY,{R4_SOURCE:normal,PENDING_SEASONAL["R4"]:HOLIDAY_R4})["state"],
                         "pdf_revision_pending_review")
        self.assertEqual(reference_state("R4",date(2027,1,7),{R4_SOURCE:HOLIDAY_R4})["state"],
                         "pdf_fingerprint_changed")
        self.assertEqual(reference_state("R4",date(2027,1,7),{R4_SOURCE:normal})["state"],
                         "pdf_fingerprint_verified")
        self.assertEqual(reference_state("R4",DAY,{})["state"],"pdf_source_unavailable_or_unchecked")

    def test_even_current_seasonal_r1_requires_full_dated_evidence(self):
        item=train()
        hashes={CHRISTMAS_SOURCE:CHRISTMAS_SHA256}
        self.assertEqual(decide_pdf(item,DAY,hashes,{})["reason"],"pdf_requires_date_corroboration")
        proof={"date":str(DAY),"line":"R1","id":item["id"],"source_url":CHRISTMAS_SOURCE,
               "sha256":CHRISTMAS_SHA256,"calls":copy.deepcopy(item["s"]),
               "planner_url":"https://rodalies.gencat.cat/ca/horaris/?origen=72305&desti=79600&dataViatge=2026-12-29&horaInici=16"}
        ledger={(str(DAY),"R1",item["id"]):proof}
        self.assertIsNone(decide_pdf(item,DAY,hashes,ledger))
        self.assertEqual(item["pdf_date_proof"]["date"],str(DAY))
        different=copy.deepcopy(item);different["s"][1][1]+=60
        self.assertIsNotNone(decide_pdf(different,DAY,hashes,ledger))
        self.assertIsNotNone(decide_pdf(item,date(2026,12,30),hashes,ledger))
        self.assertIsNotNone(decide_pdf(item,DAY,{CHRISTMAS_SOURCE:"b"*64},ledger))

    def test_shared_r11_is_scoped_and_R2_expires(self):
        holiday=date(2027,1,1)
        hashes={CHRISTMAS_R11_SOURCE:CHRISTMAS_R11_SHA256}
        self.assertNotEqual(reference_state("R11",holiday,hashes,{"n":"15900"})["state"],"pdf_fingerprint_verified")
        row={"n":"15906","source_url":CHRISTMAS_R11_SOURCE,"source_sha256":CHRISTMAS_R11_SHA256}
        self.assertEqual(reference_state("R11",holiday,hashes,row)["state"],"pdf_fingerprint_verified")
        r2=load_r2(); observed={r2["source"]:r2["document_sha256"]}
        self.assertEqual(reference_state("R2N",DAY,observed)["state"],"pdf_fingerprint_verified")
        self.assertEqual(reference_state("R2S",date(2027,1,7),observed)["state"],"outside_validity")

    def test_monitor_known_four_revisions_not_approved(self):
        sources=load_sources(today=DAY); observed=load_observations()
        revised=[url for url in sources if url.endswith(("/R4.pdf","/R1.pdf","/R11.pdf","/RL3RL4.pdf"))]
        self.assertEqual(len(revised),4)
        for url in revised:
            status,_=classify(observed[url]["observed_sha256"],sources[url],observed[url])
            self.assertEqual(status,"KNOWN_REVIEW_PENDING")
            status,_=classify("f"*64,sources[url],observed[url])
            self.assertEqual(status,"NEW_REVISION")
        self.assertEqual(exit_status([{"status":"KNOWN_REVIEW_PENDING"}]),0)
        self.assertEqual(exit_status([{"status":"NEW_REVISION"}]),2)

    def test_comparison_does_not_count_stale_ordinary_cells(self):
        hashes={CHRISTMAS_SOURCE:CHRISTMAS_SHA256,R4_SOURCE:HOLIDAY_R4}
        rows,meta=official_rows(DAY,hashes=hashes)
        self.assertGreater(len(rows["R1"]),0)
        self.assertEqual(len(rows["R4"]),0)
        self.assertGreater(meta["R4"]["historical_or_pending_rows"],0)
        self.assertNotEqual(meta["R4"]["status"],"reviewed_current_fingerprint_cells")

    def test_production_validation_refuses_missing_pdf_policy_or_source_audit(self):
        from validate_generated import validate
        with TemporaryDirectory() as tmp:
            root=Path(tmp)
            catalog={"schema":2,"batch_id":"fixturevalid12345","source":"fixture",
                     "lines":[{}]*19,"source_quality":{"source_sha256":"a"*64}}
            (root/"catalog.json").write_text(json.dumps(catalog))
            with self.assertRaisesRegex(AssertionError,"Required PDF policy evidence missing"):
                validate(root,require_pdf_policy=True)
            catalog["pdf_validity"]={"schema":1}
            (root/"catalog.json").write_text(json.dumps(catalog))
            with self.assertRaisesRegex(AssertionError,"Required source audit missing"):
                validate(root,require_pdf_policy=True)

    def test_default_dated_ledger_empty(self):
        self.assertEqual(load_confirmations(),{})

if __name__=="__main__":
    unittest.main()
