"""Regression: padded GTFS route IDs must preserve rail versus replacement bus."""
import csv, io, json, zipfile, sys, tempfile, unittest
from pathlib import Path
from datetime import date
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import build_network as b
from validate_generated import validate
from audit_gtfs import analyze

def fixture():
    routes=[{'route_id':'51T0001R3  ','route_short_name':'R3','route_long_name':'rail','route_type':'2'},
            {'route_id':'51T0002R3  ','route_short_name':'R3','route_long_name':'bus','route_type':'3'},
            {'route_id':'51T0003R3  ','route_short_name':'R3','route_long_name':'unknown','route_type':''}]
    trips=[{'trip_id':f'51T{i:05}R3','route_id':r['route_id'].strip(),'service_id':'S','trip_short_name':str(33000+i)}
           for i,r in enumerate(routes)]
    stops=[{'stop_id':'78802','stop_name':'Barcelona-Fabra i Puig','stop_lat':'41.43','stop_lon':'2.18'},
           {'stop_id':'77105','stop_name':'Centelles','stop_lat':'41.8','stop_lon':'2.22'}]
    times=[{'trip_id':t['trip_id'],'stop_id':st['stop_id']+'  ','arrival_time':hh,'departure_time':hh,'stop_sequence':i+1}
           for t in trips for i,(st,hh) in enumerate(zip(stops,['05:20:00','06:16:00']))]
    cal=[dict(service_id='S ',start_date='20261112',end_date='20261120',monday='1',tuesday='1',wednesday='1',thursday='1',friday='1',saturday='1',sunday='1')]
    out=io.BytesIO()
    with zipfile.ZipFile(out,'w') as z:
        for name,rows in [('routes.txt',routes),('trips.txt',trips),('stops.txt',stops),('stop_times.txt',times),('calendar.txt',cal)]:
            f=io.StringIO();w=csv.DictWriter(f,fieldnames=rows[0]);w.writeheader();w.writerows(rows);z.writestr(name,f.getvalue())
    return out.getvalue()

class TransportMode(unittest.TestCase):
    def test_padded_joins_preserve_modes(self):
        rows,_=b.parse_archive(fixture(),'cer',[date(2026,11,12)])
        self.assertEqual({t['mode'] for t in rows},{'rail','bus','unknown'})
        self.assertEqual({(t['mode'],t['route_type']) for t in rows},{('rail','2'),('bus','3'),('unknown','')})
        self.assertEqual(len(b.dedupe(rows)),3)
        self.assertEqual(len(b.verified_rail_services(rows)),1)
        self.assertTrue(all(t['route_id'].strip()==t['route_id'] for t in rows))
    def test_duplicate_normalized_id_is_rejected(self):
        rows=list(b.normalized_csv_rows(io.StringIO('route_id,route_type\nA  ,2\nA,3\n')))
        with self.assertRaises(ValueError):b.unique_id_index(rows,'route_id')
    def test_bus_counts_are_published_separately(self):
        import hashlib
        raw=fixture()
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            (root/'source_audit.json').write_text(json.dumps({'date_start':'2026-11-11','date_end':'2026-11-12','gtfs_sha256':hashlib.sha256(raw).hexdigest(),'by_line':{}}))
            catalog=b.build(raw,None,root,1,base=date(2026,11,12))
            line=next(l for l in catalog['lines'] if l['id']=='R3')
            self.assertEqual((line['rail_trips_in_period'],line['bus_trips_in_period'],line['unknown_mode_trips_in_period']),(1,1,1))
            self.assertEqual(catalog['mode_schema'],1)
            validate(root,1,min_stations=1)
            data=json.loads((root/'2026-11-12.json').read_text())
            bus=next(x for x in data['trains'] if x['mode']=='bus')
            bus['mode']='rail'
            (root/'2026-11-12.json').write_text(json.dumps(data))
            with self.assertRaises(AssertionError):validate(root,1,min_stations=1)
