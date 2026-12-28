import json
import sys
import unittest
from collections import defaultdict
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from reference_stations import apply_reference, REFERENCE, reference_id, resolve_reference_codes
from official_regional import load_reference, materialize_day
from compare_schedule_sources import official_rows
from datetime import date
from build_network import LINES


class StationInventoryTest(unittest.TestCase):
    def test_all_19_lines_have_stations(self):
        data=json.loads(REFERENCE.read_text(encoding='utf-8'))
        self.assertEqual(len(data['stations']),200)
        self.assertEqual(len({s['name'] for s in data['stations']}),200)
        listed={line for item in data['stations'] for line in item['lines']}
        self.assertEqual(listed,set(LINES))
        counts={line:sum(line in s['lines'] for s in data['stations']) for line in LINES}
        self.assertGreaterEqual(min(counts.values()),2)

    def test_reference_never_implies_timetable(self):
        stations={'78710':{'id':'78710','name':'Terrassa Est','lines':{'R4'},
                           'lat':41.5,'lon':2.0}}
        candidate={'71801':{'name':'Barcelona Sants','lat':41.4,'lon':2.1}}
        verified={'71801':{'display_name':'Barcelona-Sants','aliases':['Barcelona Sants']}}
        result=apply_reference(stations,candidate,{'78710':{'R4'}},verified,LINES)
        self.assertEqual(result['reference_station_count'],200)
        self.assertEqual(len(result['line_station_counts']),19)
        self.assertEqual(stations['78710']['schedule_lines'],['R4'])
        self.assertFalse(stations['78710']['reference_only'])
        self.assertIn('71801',stations)
        self.assertTrue(stations['71801']['reference_only'])
        self.assertEqual(stations['71801']['schedule_lines'],[])
        self.assertTrue(all(item['lines'] for item in stations.values()))
        self.assertGreaterEqual(len(stations),200)
        self.assertTrue(any(s['id'].startswith('ref:') for s in stations.values()))

    def test_cerbere_reference_tracks_verified_gtfs_code_and_pdf(self):
        stations={'79316':{'id':'79316','name':'Cerbère','lines':{'R11'}}}
        inventory=apply_reference(stations,{}, {'79316':{'R11'}}, {},LINES)
        historic=reference_id('Cerbère')
        self.assertEqual(historic,'ref:c15878e8005fc4f8')
        aliases=inventory['reference_code_aliases']
        self.assertEqual(aliases[historic],'79316')
        self.assertEqual(stations['79316']['reference_lines'],['R11'])
        self.assertNotIn(historic,stations)
        original=load_reference()
        resolved=resolve_reference_codes(original,aliases)
        for before,after in zip(original['services'],resolved['services']):
            self.assertEqual([m for _,m in before['stops']],[m for _,m in after['stops']])
            self.assertEqual(before['train_number'],after['train_number'])
            self.assertEqual([aliases.get(c,c) for c,_ in before['stops']],[c for c,_ in after['stops']])
        rows,_=official_rows(date(2026,12,28), aliases)
        self.assertTrue(any(row['s'][-1][0]=='79316' for row in rows['R11']))
        self.assertFalse(any(c==historic for row in rows['R11'] for c,_,_ in row['s']))
        self.assertTrue(any(c==historic for row in materialize_day(date(2026,12,28),original) for c,_,_ in row['s']))

    def test_reference_alias_remains_unresolved_without_unique_code(self):
        historic=reference_id('Cerbère')
        for candidates in ({}, {'11111':{'name':'Cerbère'},'22222':{'name':'Cerbere'}}):
            stations={}
            inventory=apply_reference(stations,candidates,{}, {},LINES)
            self.assertNotIn(historic,inventory['reference_code_aliases'])
            self.assertIn(historic,stations)
            self.assertIn('R11',stations[historic]['reference_lines'])

    def test_reference_alias_collision_rejected(self):
        row={'services':[{'line':'R11','train_number':'1','stops':[['ref:test',1],['79316',2]]}]}
        with self.assertRaises(ValueError):
            resolve_reference_codes(row,{'ref:test':'79316'})

    def test_no_fuzzy_merging_of_similar_stations(self):
        stations={'78710':{'id':'78710','name':'Terrassa Est','lines':{'R4'}}}
        apply_reference(stations,{}, {},{},LINES)
        self.assertIn('78710',stations)
        self.assertIn('ref:', ''.join(s['id'] for s in stations.values()))


if __name__=='__main__':
    unittest.main()
