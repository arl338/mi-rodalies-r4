#!/usr/bin/env python3
"""Deterministic PWA acceptance: planned contrast vs current operating evidence.
All HTTP responses and train records are synthetic; no network provider is hit.
"""
import json
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
DAY='2026-12-28'
BATCH='reliability-ui-fixture'
ORIGIN,DEST='78710','78805'
NOW=int(datetime.fromisoformat(DAY+'T07:00:00+01:00').timestamp())
def hh(h,m):return int(datetime.fromisoformat(f'{DAY}T{h:02}:{m:02}:00+01:00').timestamp())
def train(n,dep,arr):
 return {'id':'fixture-'+n,'n':n,'l':'R4','mode':'rail','src':'cer','route_id':'51T0001R4','s':[[ORIGIN,dep,dep],[DEST,arr,arr]]}
trips=[train('77512',hh(8,0),hh(8,40)),train('77514',hh(8,20),hh(9,0))]
trips[0]['official_pdf_matches']=[{'printed_number':'77512'}] # legacy cached batch
trips[1]['historical_pdf_matches']=[{'printed_number':'77514'}] # normalized batch
catalog={'schema':2,'batch_id':BATCH,'generated_at':DAY+'T06:55:00+01:00','coverage_start':DAY,'coverage_end':'2027-01-10',
 'lines':[{'id':'R4','name':'R4','present':True,'gtfs_trips_in_period':2,'scheduled_trips_in_period':2}],
 'stations':[{'id':ORIGIN,'name':'Terrassa Est','lines':['R4'],'reference_lines':['R4'],'schedule_lines':['R4']},{'id':DEST,'name':'Barcelona-Plaça de Catalunya','lines':['R4'],'reference_lines':['R4'],'schedule_lines':['R4']}],
 'source_quality':{'by_line':{}},'official_reference':{'lines':[]}}
def provider(n,dep,arr):return {'feed':'cercanias','operator':'Renfe Cercanías','product':'Cercanías R4','train':None,'cercNum':n,'depMs':dep*1000,'arrMs':arr*1000,'stops':0}
timetable={'date':DAY,'from':{'code':int(ORIGIN)},'to':{'code':int(DEST)},'total':2,'trains':[provider('77512',hh(8,0),hh(8,40)),provider('77514',hh(8,23),hh(9,3))]}
quality={'schema':1,'batch_id':BATCH,'checked_at':DAY+'T06:58:00+01:00','summary':{'reference_station_days_with_calls':2,'reference_station_days':2},'lines':{'R4':{'days':{DAY:{'reference_stations':2,'reference_stations_with_calls':2,'planned_services':2,'station_calls':4,'modes':{'rail':2}}},'stations':{ORIGIN:{'days':{DAY:{'calls':2,'incoming':0,'outgoing':2}}},DEST:{'days':{DAY:{'calls':2,'incoming':2,'outgoing':0}}}}}}}

def run():
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
  for width in (320,390,768):
   page=browser.new_page(viewport={'width':width,'height':920},locale='es-ES',timezone_id='Europe/Madrid',service_workers='block')
   errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
   page.add_init_script(f'Date.now=()=>{NOW*1000};window.__MIRODALIES_DATA_ROOT__="https://raw.githubusercontent.com/fixture/rodalies/main/data/v2/";')
   def respond(route):
    parsed=urlparse(route.request.url); path=parsed.path
    def fulfill(obj):return route.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(obj))
    if parsed.hostname in ('rodalies.test','raw.githubusercontent.com') and '/data/v2/' in path:
     raw=parsed.hostname=='raw.githubusercontent.com'
     # 320px: old Raw catalog, newest local Pages. 390px: newest Raw,
     # old Pages. 768px: both catalogs match but Raw daily files lag.
     old_catalog=(width==320 and raw) or (width==390 and not raw)
     old_file=old_catalog or (width==768 and raw)
     if path.endswith('/catalog.json'):
      return fulfill(dict(catalog,batch_id='stale-batch',generated_at='2026-12-27T06:55:00+01:00') if old_catalog else catalog)
     batch='stale-batch' if old_file else BATCH
     if path.endswith('/quality.json'):return fulfill(dict(quality,batch_id=batch))
     if path.endswith('/realtime.json'):return fulfill({'schema':1,'source':'Renfe Data GTFS-Realtime','batch_id':batch,'fixture':False,'feeds':{}})
     if path.endswith('/'+DAY+'.json'):return fulfill({'schema':2,'day':DAY,'batch_id':batch,'trains':trips if not old_file else []})
     if path.endswith('/2026-12-27.json'):return fulfill({'schema':2,'day':'2026-12-27','batch_id':batch,'trains':[]})
     return route.fulfill(status=404,body='not found')
    if parsed.hostname=='rodalies.test':
     file=ROOT/('index.html' if path=='/' else path[1:])
     if file.is_file():
      types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png'}
      return route.fulfill(status=200,content_type=types.get(file.suffix,'text/plain'),body=file.read_bytes())
     return route.fulfill(status=404,body='not found')
    if parsed.hostname=='trenalia.org':return fulfill(timetable)
    if parsed.hostname=='trenes.valfiguer.com' and path.endswith('/stations/'+ORIGIN):
     return fulfill({'station':{'code':ORIGIN},'generated_ts':NOW,'trains':[{'trip_id':trips[0]['id'],'train_number':'77512','line':'R4','service_day':DAY,'planned_ts':hh(8,0),'estimated_ts':hh(8,4),'timestamp':NOW-5,'stale':False}]})
    if path.endswith('/cancellations'):
     return fulfill({'generated_ts':NOW,'trains':[{'trip_id':trips[1]['id'],'train_number':'77514','line':'R4','service_day':DAY,'updated_at':NOW-3600}]})
    return fulfill({'generated_ts':NOW,'trains':[]})
   page.route('**/*',respond)
   page.goto('https://rodalies.test/',wait_until='domcontentloaded')
   expect(page.locator("#results .train-card")).to_have_count(2,timeout=20000)
   assert page.locator('#results .train-card').count()==2
   assert 'Horario contrastado' in page.locator('#results .train-card').nth(0).inner_text()
   assert '08:04' in page.locator('#results .train-card').nth(0).inner_text()
   assert 'Cuadro oficial cotejado' not in page.locator('#results .train-card').nth(0).inner_text()
   assert 'Cuadro oficial cotejado' not in page.locator('#results .train-card').nth(1).inner_text()
   assert 'plantilla PDF histórica' in page.locator('#results .train-card').nth(0).text_content()
   assert 'plantilla PDF histórica' in page.locator('#results .train-card').nth(1).text_content()
   assert 'Horarios discrepantes' in page.locator('#results .train-card').nth(1).inner_text()
   assert '08:20' in page.locator('#results .train-card').nth(1).inner_text()
   assert 'Cancelado' not in page.locator('#results .train-card').nth(1).inner_text()
   page.locator('#quality-panel summary').first.click()
   expect(page.locator("#quality-content")).to_contain_text("2/2 estaciones",timeout=10000)
   assert 'Terrassa Est: 2 salidas' in page.locator('#quality-content').inner_text()
   assert page.locator('html').evaluate('(element) => element.scrollWidth')<=width+2,width
   assert not errors,errors
   print('PASS',width,'px: exact and discrepant schedules, real ETA, stale cancel refused, consistent batch across stale CDN origins')
   page.close()
  browser.close()

if __name__=='__main__':run()
