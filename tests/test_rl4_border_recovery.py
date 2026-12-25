import sys
import unittest
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build_network import valid_line_stop, verified_border_station, reconcile_rl4_fragments
TZ=ZoneInfo('Europe/Madrid')
DAY='2026-12-28'
def at(h,m):return int(datetime.fromisoformat(DAY+f'T{h:02}:{m:02}:00+01:00').timestamp())
def call(c,h,m):
    t=at(h,m);return [c,t,t]
def records():
    a={'id':'r4-prefix','n':'33521','l':'R4','mode':'rail','src':'cer','day':DAY,
       's':[call('78600',5,43),call('78506',5,55)],'stations':{'78600':{},'78506':{}}}
    b={'id':'rl4-tail','n':'33521','l':'RL4','mode':'rail','src':'cer','day':DAY,
       's':[call('78506',5,55),call('78505',6,3),call('78400',7,43)],'stations':{'78506':{},'78505':{},'78400':{}}}
    ref={'services':[{'line':'RL4','train_number':'33521','calendar':'weekday','stops':[['78600',343],['78506',355],['78505',363],['78400',463]]}]}
    return a,b,ref
class ClosureRecovery(unittest.TestCase):
    def test_exact_border_endpoints_only(self):
        a={'stop_name':'La Tor de Querol-Enveig','stop_lat':'42.46','stop_lon':'1.90'}
        b={'stop_name':'Cerbère','stop_lat':'42.44','stop_lon':'3.16'}
        self.assertTrue(valid_line_stop('77310',a,'R3'))
        self.assertFalse(valid_line_stop('77310',a,'R4'))
        self.assertFalse(valid_line_stop('77311',a,'R3'))
        self.assertTrue(valid_line_stop('79316',b,'R11'))
        self.assertFalse(valid_line_stop('79316',b,'R3'))
        self.assertFalse(verified_border_station('77310',dict(a,stop_name='Other')))
    def test_exact_complete_row_no_lost_call(self):
        a,b,ref=records();old=list(a['s'][:-1])+list(b['s'])
        result,n=reconcile_rl4_fragments([a,b],ref)
        self.assertEqual(n,1);self.assertEqual(len(result),1)
        self.assertEqual(result[0]['s'],old)
        self.assertEqual(result[0]['id'],'rl4-tail')
        self.assertEqual(result[0]['rl4_fragment_proof']['source_fragment_id'],'r4-prefix')
        self.assertNotIn('alternative_trip_ids',result[0])
    def test_ambiguous_or_mismatched_stays_unmerged(self):
        for tweak in ('clock','bus','date','wrong_number','one_more_candidate','omitted_call'):
            a,b,ref=records();items=[a,b]
            if tweak=='clock':a['s'][1]=call('78506',5,56)
            if tweak=='bus':b['mode']='bus'
            if tweak=='date':b['day']='2026-12-29'
            if tweak=='wrong_number':b['n']='33523'
            if tweak=='one_more_candidate':items.append(dict(b,id='other'))
            if tweak=='omitted_call':ref['services'][0]['stops'].pop(2)
            result,n=reconcile_rl4_fragments(items,ref)
            self.assertEqual(n,0,tweak);self.assertEqual(len(result),len(items),tweak)
if __name__=='__main__':unittest.main()
