"""Regression cases for independently reproduced source-boundary defects."""
from copy import deepcopy
from datetime import date
import io, json, sys, unittest, zipfile
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import build_network as B
from normalization import ordered_pdf_coverage, select_pdf_rows, validate_pdf_trip
from guard_catalog_regression import evaluate, overlap_warnings
from reference_stations import apply_reference, reference_id
from test_builder import make_zip
from tempfile import TemporaryDirectory

class NormalizationTests(unittest.TestCase):
    def test_opaque_station_ids_not_collapsed(self):
        self.assertNotEqual(B.stop_key('vendor-A-12345'),B.stop_key('vendor-B-12345'))
        self.assertEqual(B.stop_key(' 79316 '),'79316')
    def test_conflicting_station_candidate_not_resolved_by_active_status(self):
        stations={'79316':{'id':'79316','name':'Cerbère','lines':{'R11'}}}
        inventory=apply_reference(stations,{'11111':{'name':'Cerbère'}},{'79316':{'R11'}},{},B.LINES)
        self.assertNotIn(reference_id('Cerbère'),inventory['reference_code_aliases'])
        self.assertTrue(inventory['ambiguous_matches'])
    def test_scope_and_conflicting_line(self):
        self.assertIsNone(B.infer_line({'trip_id':'UNKNOWN00001R4'},{'route_id':'9999','route_short_name':'C4'}))
        self.assertIsNone(B.infer_line({'trip_id':'X'},{'route_id':'51T0001R4','route_short_name':'R1'}))
        self.assertIsNone(B.infer_line({'trip_id':'X'},{'route_id':'51T0001R2N','route_short_name':'R4'}))
        self.assertEqual(B.infer_line({'trip_id':'X'},{'route_id':'51T0001R2N','route_short_name':'R2'}),'R2N')
    def test_optional_missing_vs_malformed(self):
        mem=io.BytesIO()
        with zipfile.ZipFile(mem,'w') as z:
            z.writestr('calendar_dates.txt','service_id, service_id,date,exception_type\nA,B,20261228,1')
        with zipfile.ZipFile(mem) as z:
            self.assertEqual(B.load_optional(z,'calendar.txt'),[])
            with self.assertRaises(ValueError): B.load_optional(z,'calendar_dates.txt')
    def test_duplicate_table_and_invalid_utf8(self):
        mem=io.BytesIO()
        with zipfile.ZipFile(mem,'w') as z:
            z.writestr('a/calendar.txt','service_id\nX')
            z.writestr('b/calendar.txt','service_id\nY')
            z.writestr('calendar_dates.txt',b'service_id\n\xff')
        with zipfile.ZipFile(mem) as z:
            with self.assertRaises(ValueError): B.load_optional(z,'calendar.txt')
            with self.assertRaises(UnicodeError): B.load_optional(z,'calendar_dates.txt')
    def test_conflicting_exceptions_order_independent(self):
        day=date(2026,12,28)
        added={'service_id':'S','date':'20261228','exception_type':'1'}
        removed={**added,'exception_type':'2'}
        for ex in ([removed,added],[added,removed],[added,{**added,'exception_type':'9'}]):
            self.assertNotIn(day,B.service_days([],ex,[day])['S'])
        self.assertIn(day,B.service_days([],[added,added],[day])['S'])
    def test_partial_is_not_full_and_is_reported(self):
        pdf={'l':'R11','id':'printed','n':'15900','src':'official-regional-pdf','s':[['1',100,100],['2',200,200],['3',300,300]]}
        old={**pdf,'id':'gtfs','src':'cer','mode':'rail','s':[pdf['s'][0],pdf['s'][-1]]}
        self.assertFalse(ordered_pdf_coverage(pdf,old))
        diagnostics=[]
        self.assertEqual(select_pdf_rows([pdf],[old],diagnostics=diagnostics),[])
        self.assertEqual(diagnostics[0]['reason'],'partial_or_ambiguous_match')
        self.assertEqual(diagnostics[0]['complete_matches'],0)
        self.assertEqual(select_pdf_rows([pdf],[{**old,'mode':'bus'}]),[pdf])
        self.assertTrue(ordered_pdf_coverage(pdf,{**pdf,'mode':'rail'}))
    def test_invalid_pdf_station_or_time_is_isolated(self):
        stations={'1':{'reference_lines':['R11']},'2':{'reference_lines':['R11']}}
        row={'l':'R11','s':[['1',100,100],['2',200,200]]}
        self.assertTrue(validate_pdf_trip(row,stations))
        self.assertFalse(validate_pdf_trip({**row,'s':[['1',100,100],['missing',200,200]]},stations))
        self.assertFalse(validate_pdf_trip({**row,'s':[['1',100,110],['2',105,200]]},stations))
    def test_broken_optional_pdf_keeps_core(self):
        with patch.object(B,'load_official_supplement',side_effect=ValueError('bad PDF')),patch.object(B,'load_official_regional',side_effect=ValueError('bad regional')):
            with TemporaryDirectory() as d:
                cat=B.build(make_zip(),None,d,1,date(2026,11,12))
                self.assertTrue(any(x['present'] for x in cat['lines']))
                self.assertEqual(cat['normalization']['counts']['reference_rejected'],2)
    def test_line_loss_and_directional_visibility(self):
        old={'schema':2,'coverage_start':'2026-12-28','lines':[{'id':l,'present':True,'scheduled_trips_in_period':70} for l in B.LINES],'stations':[]}
        new=deepcopy(old)
        row=next(x for x in new['lines'] if x['id']=='R14')
        row.update(present=False,scheduled_trips_in_period=0)
        self.assertTrue(any('R14' in x for x in evaluate(old,new)))
        before={'lines':{'R14':{'days':{'2026-12-28':{'planned_services':4,'modes':{'rail':4}}},'stations':{'X':{'days':{'2026-12-28':{'incoming':3,'outgoing':2}}}}}}}
        after=deepcopy(before);after['lines']['R14']['stations']={};after['lines']['R14']['days']['2026-12-28']['modes']={'bus':4}
        hard,warn=overlap_warnings(before,after)
        self.assertFalse(hard);self.assertEqual(len(warn),3)
        after['lines']['R14']['days']['2026-12-28']['planned_services']=0
        self.assertTrue(overlap_warnings(before,after)[0])

    def test_calendar_required_columns(self):
        zbuf=io.BytesIO()
        with zipfile.ZipFile(zbuf,'w') as z:
            z.writestr('calendar_dates.txt','service_id,day,exception_type\nS,20261228,2')
        with zipfile.ZipFile(zbuf) as z:
            with self.assertRaises(ValueError): B.load_optional(z,'calendar_dates.txt')
    def test_conflicting_duplicate_gtfs_is_not_silently_merged(self):
        a={'day':'2026-12-28','l':'R11','mode':'rail','n':'12345','id':'a','s':[['1',100,100],['2',200,200],['3',300,300]]}
        b={**a,'id':'b','s':[['1',100,100],['2',220,220],['3',300,300]]}
        diagnostics=[]
        self.assertEqual(B.dedupe([a,b],diagnostics),[])
        self.assertEqual(diagnostics[0]['reason'],'conflicting_duplicate_itineraries')
        self.assertEqual(B.dedupe([a,{**a,'id':'b','s':[a['s'][0],a['s'][-1]]}]),[a])
