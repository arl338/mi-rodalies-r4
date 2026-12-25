import importlib.util
import sys
import unittest
from datetime import datetime, date
from pathlib import Path
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from compare_schedule_sources import (call_compare,compare_official,compare_trenalia_day,
    normalize_trenalia,compare,number,trip_interval)
DAY=date(2026,12,28)
T=int(datetime(2026,12,28,8,tzinfo=ZoneInfo('Europe/Madrid')).timestamp())

def record(line='R2N',train='00042',mode='rail',ident='a'):
    return {'id':ident,'l':line,'n':train,'src':'cer','mode':mode,
            's':[['72400',T,T],['71707',T+300,T+360],['71801',T+1200,T+1260]]}

def payload(n='42',line='R2',dep=T,arr=T+1200,stops=1):
    return {'date':DAY.isoformat(),'from':{'code':72400},'to':{'code':71801},
            'total':1,'trains':[{'feed':'cercanias','operator':'Renfe Cercanías',
            'train':None,'cercNum':n,'product':'Cercanías '+line,'depMs':dep*1000,
            'arrMs':arr*1000,'stops':stops}]}

class ComparisonTests(unittest.TestCase):
    def test_exact_printed_cells_subset_and_direction(self):
        pdf={**record(), 's':[['72400',T,T],['71801',T+1260,T+1260]]}
        m=call_compare(pdf,record())
        self.assertEqual(m['cells'],2)
        self.assertEqual(m['exact_printed_calls'],2)
        self.assertFalse(m['whole_station_list'])
        self.assertIsNone(call_compare({**pdf,'s':pdf['s'][::-1]},record()))
        self.assertIsNone(call_compare(pdf,record(mode='bus')))
        self.assertIsNone(call_compare(pdf,record(train='99')))
    def test_no_match_when_one_printed_call_missing_or_clock_diff(self):
        pdf=record()
        train=record()
        train['s'][1]=['71709',T+300,T+360]
        self.assertIsNone(call_compare(pdf,train))
        train=record()
        train['s'][1]=['71707',T+500,T+500]
        self.assertIsNone(call_compare(pdf,train))
    def test_ambiguity_not_matches(self):
        output=compare_official([record()],[record(),record(ident='b')],{'status':'test'})
        self.assertEqual(output['ambiguous_reference_rows'],1)
        self.assertEqual(output['matched_reference_rows'],0)
    def test_trenalia_r2_generic_unique_id_and_exact_od_counts(self):
        data=compare_trenalia_day(payload(),DAY,'72400','71801','R2N',[record()])
        self.assertEqual(data['counts']['exact_od_times'],1)
        self.assertEqual(data['counts']['intermediate_count_equal'],1)
        self.assertEqual(data['gtfs_without_provider_match'],0)
        self.assertEqual(data['status'],'compared')
    def test_trenalia_branch_not_inferred_without_gtfs_identity(self):
        data=compare_trenalia_day(payload(n='77'),DAY,'72400','71801','R2N',[record()])
        self.assertEqual(data['counts']['generic_R2_unassigned'],1)
        self.assertEqual(data['gtfs_without_provider_match'],1)
    def test_difference_vs_unsupported(self):
        data=compare_trenalia_day(payload(arr=T+1260,stops=2),DAY,'72400','71801','R2N',[record()])
        self.assertEqual(data['counts']['clock_discrepancy'],1)
        self.assertEqual(data['counts']['intermediate_count_discrepancy'],1)
        p=payload();p['trains'][0]['feed']='renfe'
        data=compare_trenalia_day(p,DAY,'72400','71801','R2N',[record()])
        self.assertEqual(data['status'],'no_supported_product')
    def test_endpoint_date_hard_reject(self):
        p=payload();p['to']={'code':71802}
        with self.assertRaises(ValueError):normalize_trenalia(p,DAY,'72400','71801')
    def test_generated_19_lines_current_batch(self):
        d=ROOT/'data/v2'
        import json
        day=date.fromisoformat(json.loads((d/'catalog.json').read_text())['coverage_start'])
        report=compare(d,day)
        self.assertEqual(len(report['lines']),19)
        self.assertEqual(report['summary']['trenalia_status'],{'not_run':38})
        self.assertFalse(report['external_fetch_attempted'])
        self.assertTrue(report['batch_id'])
        self.assertTrue(report['summary']['gtfs_calls']>0)
        self.assertTrue(all('station_calls' in r['gtfs'] and 'station_calls' in r['generalitat'] for r in report['lines']))
if __name__=='__main__':unittest.main()
