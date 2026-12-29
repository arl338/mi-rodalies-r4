import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build_network import reconcile_pdf_rail_duplicates

class ProofMatching(unittest.TestCase):
    def row(self, number, src, mode, shift=0):
        return {'l':'RT2','n':number,'src':src,'mode':mode,
                's':[['00001',100+shift,120+shift],['00002',500+shift,520+shift]]}

    def test_complete_match_preserves_gtfs_and_alias(self):
        old=self.row('15211','cer','rail')
        pdf=self.row('33511','official-supplement-pdf','rail',30)
        self.assertEqual(reconcile_pdf_rail_duplicates([old],[pdf]),[])
        self.assertEqual(old['n'],'15211')
        self.assertEqual(old['historical_pdf_matches'][0]['printed_number'],'33511')

    def test_never_suppress_bus_or_ambiguous_match(self):
        pdf=self.row('33511','official-supplement-pdf','rail')
        self.assertEqual(reconcile_pdf_rail_duplicates([self.row('1','cer','bus')],[pdf]),[pdf])
        self.assertEqual(reconcile_pdf_rail_duplicates([self.row('1','cer','rail'),self.row('2','cer','rail')],[pdf]),[pdf])

    def test_never_suppress_partial_route_or_competing_pdf(self):
        old=self.row('1','cer','rail')
        pdf=self.row('33511','official-supplement-pdf','rail')
        partial=dict(pdf,s=pdf['s']+[['00003',700,700]])
        self.assertEqual(reconcile_pdf_rail_duplicates([old],[partial]),[partial])
        self.assertEqual(reconcile_pdf_rail_duplicates([old],[pdf,dict(pdf,n='33512')]),[pdf,dict(pdf,n='33512')])
