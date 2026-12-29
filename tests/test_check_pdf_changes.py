import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from check_pdf_changes import classify, exit_status, scan, load_sources, load_observations, check_url, fetch_hash, expiring_references

A = 'a' * 64
B = 'b' * 64
C = 'c' * 64
URL = 'https://rodalies.gencat.cat/a.pdf'
OBS = {'observed_sha256': B, 'review_note': 'pending content review'}

class PdfMonitor(unittest.TestCase):
    def test_verified_unchanged(self):
        self.assertEqual(classify(A, {'r1': A}, OBS), ('UNCHANGED', []))

    def test_known_change_stays_pending(self):
        self.assertEqual(classify(B, {'r1': A}, OBS), ('KNOWN_REVIEW_PENDING', ['r1']))

    def test_pending_shared_pdf_does_not_inherit_validation(self):
        self.assertEqual(classify(B, {'rl3': B, 'rl4': None}, OBS),
                         ('KNOWN_REVIEW_PENDING', ['rl4']))

    def test_new_hash_alerts_even_without_verified_baseline(self):
        self.assertEqual(classify(C, {'r1': A}, OBS), ('NEW_REVISION', ['r1']))
        self.assertEqual(classify(C, {'r11': None}, OBS), ('NEW_REVISION', ['r11']))
        self.assertEqual(classify(C, {'r1': A}, None), ('NEW_REVISION', ['r1']))
        self.assertEqual(classify(C, {'r11': None}, None), ('NO_VERIFIED_BASELINE', ['r11']))

    def test_technical_error_distinct_from_review_alert(self):
        def fail(url):
            raise OSError('download failed')
        rows = scan({URL: {'r1': A}}, {}, fail)
        self.assertEqual(rows[0]['status'], 'UNAVAILABLE')
        self.assertEqual(exit_status(rows), 1)
        self.assertEqual(exit_status([{'status':'NEW_REVISION'}]), 2)
        self.assertEqual(exit_status([{'status':'NO_VERIFIED_BASELINE'}]), 2)
        self.assertEqual(exit_status([{'status':'UNCHANGED'}, {'status':'KNOWN_REVIEW_PENDING'}]), 0)

    def test_retries_only_transient_errors(self):
        calls=[]
        def fetch(url):
            calls.append(url)
            if len(calls)<3: raise OSError("temporary")
            return B
        self.assertEqual(fetch_hash(URL,fetch,lambda _:None),B)
        self.assertEqual(len(calls),3)
        calls.clear()
        self.assertEqual(fetch_hash(URL,lambda url: (calls.append(url) or C),lambda _:None),C)
        self.assertEqual(len(calls),1)
    def test_R2_expired_source_retired_but_review_visible(self):
        from datetime import date
        old=next(u for u in load_sources(today=date(2027,1,6)) if "R2_2026" in u)
        self.assertNotIn(old,load_sources(today=date(2027,1,7)))
        warnings=expiring_references(today=date(2027,1,7))
        self.assertTrue(any(x["source"]==old and x["status"]=="EXPIRED" for x in warnings))

    def test_real_config_and_source_allowlist(self):
        from datetime import date
        sources = load_sources(today=date(2026,12,25))
        observed = load_observations()
        self.assertEqual(len(sources), 15)
        self.assertEqual(len(load_sources(today=date(2027,1,7))),10)
        self.assertTrue(set(observed) <= set(sources))
        shared = next(v for k,v in sources.items() if k.endswith('RL3RL4.pdf'))
        self.assertIsNone(shared['additional_official_timetables.json'])
        for url in ['http://rodalies.gencat.cat/a.pdf','https://rodalies.gencat.cat.evil.test/a.pdf',
                    'https://user@rodalies.gencat.cat/a.pdf','https://rodalies.gencat.cat:444/a.pdf']:
            with self.assertRaises(ValueError):
                check_url(url)
