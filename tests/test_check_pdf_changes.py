import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from check_pdf_changes import classify, exit_status, scan, load_sources, load_observations, check_url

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

    def test_real_config_and_source_allowlist(self):
        from datetime import date
        sources = load_sources(today=date(2026,12,25))
        observed = load_observations()
        self.assertEqual(len(sources), 13)
        self.assertEqual(len(load_sources(today=date(2027,1,7))),11)
        self.assertTrue(set(observed) <= set(sources))
        shared = next(v for k,v in sources.items() if k.endswith('RL3RL4.pdf'))
        self.assertIsNone(shared['additional_official_timetables.json'])
        for url in ['http://rodalies.gencat.cat/a.pdf','https://rodalies.gencat.cat.evil.test/a.pdf',
                    'https://user@rodalies.gencat.cat/a.pdf','https://rodalies.gencat.cat:444/a.pdf']:
            with self.assertRaises(ValueError):
                check_url(url)
