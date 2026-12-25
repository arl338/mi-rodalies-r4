"""Synthetic quality coverage validates sources, date rollover and failures."""
import json
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build_quality_report import coverage, validate_quality, compare_quality

TZ=ZoneInfo('Europe/Madrid')
BATCH='synthetic-quality-batch'
DAY='2027-01-01'
NOW=datetime(2027,1,1,8,tzinfo=TZ)

def t(day,hour):return int(datetime.fromisoformat(day+'T'+hour+':00+01:00').timestamp())

def trip(id,line,source,mode,*cells):
    return {'id':id,'l':line,'src':source,'mode':mode,'s':[[s,x,x] for s,x in cells]}

class QualityReportTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
        self.catalog={'schema':2,'batch_id':BATCH,'generated_at':'2027-01-01T07:00:00+01:00',
            'coverage_start':DAY,'coverage_end':DAY,'source_quality':{'source_sha256':'test-sha'},
            'lines':[{'id':'R1'},{'id':'R2N'}],
            'stations':[{'id':'A','name':'A','reference_lines':['R1','R2N']},
                        {'id':'B','name':'B','reference_lines':['R1']},
                        {'id':'C','name':'C','reference_lines':['R1']},
                        {'id':'D','name':'D','reference_lines':[]}],
            'document_review':[{'source':'R1','review_due':True}]}
        self.raw={'gtfs_sha256':'test-sha','generated_at':'2027-01-01T06:00:00+01:00',
            'date_start':'2026-12-31','date_end':DAY,'source':'https://example.test/gtfs',
            'by_line':{'R1':{'by_date':{DAY:{'active_trip_ids':1}}}}}
        self.write('catalog.json',self.catalog);self.write('source_audit.json',self.raw)
        self.write('2026-12-31.json', self.daily('2026-12-31',[
            trip('late','R1','cer','rail',('A',t('2026-12-31','23:55')),('B',t(DAY,'00:03')),('D',t(DAY,'00:10')))]))
        self.write(DAY+'.json', self.daily(DAY,[
            trip('bus','R1','cer','bus',('A',t(DAY,'06:00')),('B',t(DAY,'06:10'))),
            trip('pdf','R1','official-r1-pdf','rail',('B',t(DAY,'07:00')),('A',t(DAY,'07:10')))]))
    def tearDown(self): self.tmp.cleanup()
    def write(self,name,data):(self.root/name).write_text(json.dumps(data),encoding='utf8')
    def daily(self,day,trains):return {'schema':2,'batch_id':BATCH,'day':day,'trains':trains}
    def test_coverage_civil_day_and_sources(self):
        q=coverage(self.root,now=NOW);self.assertEqual(q['scope'],'planned_timetable_only')
        l=q['lines']['R1'];d=l['days'][DAY];b=l['stations']['B']['days'][DAY]
        self.assertEqual((d['planned_services'],d['station_calls']), (2,6))
        self.assertEqual(d['missing_station_ids'],['C'])
        self.assertEqual(d['quality'],'gtfs_and_source_reference_present')
        self.assertEqual((b['incoming'],b['outgoing'],b['calls']),(2,2,3))
        self.assertEqual(b['modes'],{'rail':2,'bus':1})
        self.assertFalse(l['stations']['D']['reference_station'])
        self.assertEqual(l['stations']['C']['days'][DAY]['quality'],'no_published_calls')
        self.assertEqual(q['lines']['R2N']['days'][DAY]['raw_gtfs']['status'],'no_explicit_raw_line_records')
        self.assertEqual(q['comparison']['status'],'not_run')
        self.assertEqual(q['source_states']['official_documents']['R1']['state'],'review_due')
        self.assertTrue(validate_quality(q,self.catalog))
    def test_missing_or_mixed_source_is_unsafe(self):
        self.raw['gtfs_sha256']='bad';self.write('source_audit.json',self.raw)
        with self.assertRaisesRegex(ValueError,'SHA'):coverage(self.root,now=NOW)
    def test_overlap_loss_is_advisory_not_false_cancellation(self):
        before=coverage(self.root,now=NOW)
        self.write(DAY+'.json', self.daily(DAY,[]))
        after=coverage(self.root,now=NOW)
        changes=compare_quality(before,after)
        self.assertEqual(len(changes),1)
        self.assertEqual(changes[0]['lost_published_station_ids'],['A'])
        self.assertEqual(changes[0]['status'],'coverage_change_requires_source_review')
        self.assertTrue(validate_quality(after,self.catalog))
    def test_external_unavailable_is_not_structural_failure(self):
        comparison={'schema':1,'batch_id':BATCH,'date':DAY,'checked_at':NOW.isoformat(),
                    'external_fetch_attempted':True,'lines':[{'line':'R1','trenalia':{'status':'unavailable'}},
                    {'line':'R2N','trenalia':{'status':'unavailable'}}]}
        self.write('schedule_comparison.json',comparison)
        q=coverage(self.root,self.root/'schedule_comparison.json',NOW)
        self.assertTrue(q['comparison']['external_fetch_attempted'])
        self.assertEqual(q['lines']['R1']['comparison']['trenalia']['status'],'unavailable')
        comparison['batch_id']='wrong';self.write('schedule_comparison.json',comparison)
        with self.assertRaisesRegex(ValueError,'batch/date'):coverage(self.root,self.root/'schedule_comparison.json',NOW)
    def test_corrupted_counts_rejected(self):
        q=coverage(self.root,now=NOW)
        q['lines']['R1']['stations']['B']['days'][DAY]['incoming']=999
        with self.assertRaisesRegex(ValueError,'Invalid station quality'):validate_quality(q,self.catalog)
    def test_realtime_diagnostic_is_historical_and_never_embeds_payload(self):
        snapshot={'schema':1,'batch_id':BATCH,'generated_at':'2027-01-01T07:30:00+01:00','fixture':False,
                  'feeds':{k:{'status':'ok','fresh_at_capture':True,'payload':{'secret':'omitted'}}
                           for k in ('positions','updates','alerts')}}
        self.write('realtime.json',snapshot)
        q=coverage(self.root,now=NOW,realtime=self.root/'realtime.json')
        r=q['source_states']['realtime_diagnostic']
        self.assertEqual(r['status'],'diagnostic_capture_only')
        self.assertNotIn('payload',r['feeds']['positions'])
        snapshot['fixture']=True;self.write('realtime.json',snapshot)
        with self.assertRaisesRegex(ValueError,'synthetic'):coverage(self.root,now=NOW,realtime=self.root/'realtime.json')
    def test_older_raw_check_separate_from_publisher_timestamp(self):
        self.raw['generated_at']='2026-12-31T23:45:00+01:00';self.write('source_audit.json',self.raw)
        q=coverage(self.root,now=NOW)
        self.assertEqual(q['source_states']['gtfs']['state'],'audit_older_than_current_madrid_day')
        self.assertIsNone(q['source_states']['gtfs']['publisher_update_time'])

if __name__=='__main__':unittest.main()
