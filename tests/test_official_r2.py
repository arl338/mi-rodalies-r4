import sys
import unittest
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from official_r2 import load_reference, materialize_day, reconcile_day, supplement_day

TZ=ZoneInfo("Europe/Madrid")
class R2OfficialSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.reference=load_reference()

    def test_two_commercial_lines_both_directions(self):
        rows=self.reference['services']
        self.assertEqual(len(rows),413)
        counts={}
        for row in rows:
            key=(row['line'],row['calendar'],row['direction'])
            counts[key]=counts.get(key,0)+1
        self.assertEqual(counts,{
           ('R2N','weekday','forward'):37,('R2N','weekday','reverse'):37,
           ('R2S','weekday','forward'):68,('R2S','weekday','reverse'):67,
           ('R2N','weekend','forward'):36,('R2N','weekend','reverse'):35,
           ('R2S','weekend','forward'):67,('R2S','weekend','reverse'):66})

    def test_exact_printed_times(self):
        data=materialize_day(date(2026,12,28),self.reference)
        self.assertEqual(len(data),209)
        source=next(t for t in data if t['l']=='R2N' and
                    t['s'][0][0]=='79400' and t['s'][-1][0]=='72400')
        self.assertEqual(datetime.fromtimestamp(source['s'][0][2],TZ).strftime('%H:%M'),'04:57')
        self.assertEqual(datetime.fromtimestamp(source['s'][-1][2],TZ).strftime('%H:%M'),'05:30')

    def test_calendar(self):
        for day in (date(2026,12,26),date(2026,12,27),date(2027,1,1),date(2027,1,6)):
            self.assertEqual(len(materialize_day(day,self.reference)),204)
        self.assertEqual(len(materialize_day(date(2026,12,25),self.reference)),189)
        self.assertEqual(materialize_day(date(2026,12,21),self.reference),[])
        self.assertEqual(materialize_day(date(2027,1,7),self.reference),[])

    def test_unique_match_preserves_identity_and_source(self):
        day=date(2026,12,28)
        pdf=materialize_day(day,self.reference)[0]
        gtfs={**pdf,'l':'R2','id':'train-123','n':'123','src':'cer','mode':'rail'}
        gtfs['s']=[[c,a-60,d+60] for c,a,d in gtfs['s']]
        before=gtfs['s'][:]
        report=reconcile_day(day,[gtfs],self.reference)
        self.assertEqual(report['R2N'],1)
        self.assertEqual(gtfs['l'],'R2N')
        self.assertEqual(gtfs['n'],'123')
        self.assertEqual(gtfs['id'],'train-123')
        self.assertEqual(gtfs['src'],'cer')
        self.assertEqual(gtfs['gtfs_label'],'R2')
        self.assertEqual(gtfs['s'],before)
        self.assertEqual(supplement_day(day,[gtfs],self.reference),[])

    def test_unmatched_and_ambiguous_stay_generic_no_append(self):
        day=date(2026,12,28)
        pdf=materialize_day(day,self.reference)[0]
        for trains in (
            [{**pdf,'l':'R2','mode':'bus'}],
            [{**pdf,'l':'R2','mode':'rail','s':pdf['s'][1:]}],
            [{**pdf,'l':'R2','mode':'rail'}, {**pdf,'l':'R2','mode':'rail','id':'duplicate'}],
            [{**pdf,'l':'R2','mode':'rail','s':[[c,a+180,d+180] for c,a,d in pdf['s']]}],
        ):
            self.assertEqual(supplement_day(day,trains,self.reference),[])
            self.assertTrue(all(t['l']=='R2' for t in trains))
        late=[{**pdf,'l':'R2','mode':'rail'}]
        self.assertEqual(supplement_day(date(2027,1,7),late,self.reference),[])
        self.assertEqual(late[0]['l'],'R2')

if __name__=='__main__': unittest.main()
