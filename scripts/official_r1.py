"""Verified schedule-only R1 service enrichment from current Rodalies PDF.

The R1 PDF contains 27 station columns L'Hospitalet <-> Maçanet.
All 123 R1 GTFS instances on 2026-11-12 independently matched >=2 PDF
station/time cells. Only directly observed official cells are imported.
No scheduled trains are invented between Molins de Rei and L'Hospitalet.
"""
from __future__ import annotations
import json
from functools import lru_cache
from datetime import datetime,time,timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
from service_calendar import weekend_template

REFERENCE=Path(__file__).resolve().parents[1]/'data/reference/r1_official_timetable.json'
SOURCE='https://rodalies.gencat.cat/web/.content/02_Horaris/horaris/R1.pdf'
TZ=ZoneInfo('Europe/Madrid')
WESTERN_EXTENSION={'72300','72301','72302','72303'}
CHRISTMAS_REFERENCE=REFERENCE.with_name('r1_christmas_2026_timetable.json')
CHRISTMAS_SOURCE='https://rodalies.gencat.cat/web/.content/01_Actualitat/2026/12_17_Reduccio_Nadal/R1_2026-a-partir-22-12-26-NADAL.pdf'
CHRISTMAS_SHA256='e07862a70ca62c90646c79c7e66bd65284023af579e90cdb99a19ba765a6bfa6'
CHRISTMAS_START='2026-12-22'
CHRISTMAS_END='2027-01-06'

def christmas_period(day):
    return CHRISTMAS_START<=day.isoformat()<=CHRISTMAS_END

@lru_cache(maxsize=1)
def load_christmas_reference():
    doc=json.loads(CHRISTMAS_REFERENCE.read_text(encoding='utf8'))
    if (doc.get('schema'), doc.get('source'), doc.get('pdf_sha256'),doc.get('valid_from'),doc.get('valid_until'))!=(1,CHRISTMAS_SOURCE,CHRISTMAS_SHA256,CHRISTMAS_START,CHRISTMAS_END):
        raise ValueError('Invalid dated R1 Christmas timetable provenance')
    ordinary=load_reference()
    ids={s['id'] for s in ordinary['services']}
    expected={('weekday','east'):78,('weekday','west'):77,('weekend','east'):65,('weekend','west'):65}
    counts={key:0 for key in expected}; known=set(); exact=0
    for direction in ('east','west'):
        if doc['station_order_'+direction]!=ordinary['station_order_'+direction]:raise ValueError('R1 Christmas station order changed')
    for row in doc['services']:
        key=(row['calendar'],row['direction']); counts[key]+=1
        stops=row['stops']; order=doc['station_order_'+row['direction']]
        if len(stops)<2 or any(c not in order or not isinstance(m,int) or not 0<=m<1800 for c,m in stops):raise ValueError('R1 Christmas malformed station/time')
        if any(order.index(stops[i-1][0])>=order.index(stops[i][0]) or stops[i-1][1]>stops[i][1] for i in range(1,len(stops))):raise ValueError('R1 Christmas station order/time not monotone')
        if row['id'] in known:raise ValueError('R1 Christmas duplicate ID')
        known.add(row['id']);exact+=row['id'] in ids
        marked=row.get('cancelled_stops',[])
        if marked and (row.get('cancelled_date') not in ('2026-12-24','2026-12-25') or any(stop not in stops for stop in marked)):
            raise ValueError('R1 Christmas unsupported cancellation')
    if counts!=expected or exact!=230:raise ValueError('R1 Christmas published grid changed; revalidate extraction')
    return doc


def load_reference(path=REFERENCE):
    doc=json.loads(Path(path).read_text(encoding='utf8'))
    if doc.get('schema')!=1 or doc.get('line')!='R1' or doc.get('source')!=SOURCE:
        raise ValueError('Invalid official R1 timetable document')
    expected={('weekday','east'):95,('weekday','west'):95,
              ('weekend','east'):69,('weekend','west'):69}
    counts={key:0 for key in expected}
    ids=set()
    for service in doc.get('services',[]):
        key=(service['calendar'],service['direction'])
        if key not in expected:raise ValueError('Unverified R1 direction/calendar')
        stops=service['stops']
        if len(stops)<2 or any(not isinstance(m,int) or not 0<=m<1800 for _,m in stops):
            raise ValueError('Invalid R1 PDF time cell')
        if any(stops[i][1]<stops[i-1][1] for i in range(1,len(stops))):
            raise ValueError('Invalid R1 PDF chronology')
        if len(set(x[0] for x in stops))!=len(stops):
            raise ValueError('Repeated station in one R1 service')
        if any(code in WESTERN_EXTENSION for code,_ in stops):
            raise ValueError('PDF does not document Molins/Cornella segment')
        if service['id'] in ids:raise ValueError('Duplicate service ID')
        ids.add(service['id']);counts[key]+=1
    if counts!=expected:raise ValueError('R1 PDF changed, re-extraction and independent validation required')
    return doc

def service_calendar(day):
    # These verified holiday dates use the weekend table in the R1 PDF.
    return weekend_template(day)

def materialize_day(day,ref):
    cal=service_calendar(day)
    seasonal=christmas_period(day)
    if seasonal:ref=load_christmas_reference()
    anchor=datetime.combine(day,time.min,tzinfo=TZ)
    result=[]
    for service in ref['services']:
        if service['calendar']!=cal:continue
        calls=service['stops']
        if service.get('cancelled_date')==day.isoformat():
            calls=[stop for stop in calls if stop not in service.get('cancelled_stops',[])]
        if len(calls)<2:continue
        stops=[[code,int((anchor+timedelta(minutes=minute)).timestamp()),
                int((anchor+timedelta(minutes=minute)).timestamp())] for code,minute in calls]
        result.append({'id':service['id']+'-'+day.isoformat(),'n':'','l':'R1',
                       'src':'official-r1-pdf','dest':stops[-1][0],'s':stops})
        if seasonal:
            result[-1]['source_url']=CHRISTMAS_SOURCE
            result[-1]['source_sha256']=CHRISTMAS_SHA256
    return result

def same_service(pdf,gtfs):
    """Two exact independent station/time cells, same line and stop order.
    Never suppress a train one minute before or after another one.
    """
    if gtfs.get('l')!='R1':return False
    stamps={s[0]:s[2] for s in pdf['s']}
    consecutive=[s for s in gtfs.get('s',[]) if s[0] in stamps and s[2]==stamps[s[0]]]
    if len(consecutive)<2:return False
    pdfindices=[list(stamps).index(s[0]) for s in consecutive]
    return all(pdfindices[i]>pdfindices[i-1] for i in range(1,len(pdfindices)))

def supplement_day(day,gtfs,reference):
    additions=[]
    for pdf in materialize_day(day,reference):
        if any(same_service(pdf,t) for t in gtfs) or any(same_service(pdf,t) for t in additions):
            continue
        additions.append(pdf)
    return additions

def reference_metadata(reference,counts):
    return {'source':reference['source'],'document_sha256':reference['pdf_sha256'],
            'verified_date':reference['verified_date'],
            'scope':'L Hospitalet de Llobregat <-> Maçanet-Massanes, 27 directly observed stops',
            'weekday_trajectories':190,'weekend_trajectories':138,
            'count_by_day':counts,
            'seasonal_reference':{'source':CHRISTMAS_SOURCE,'document_sha256':CHRISTMAS_SHA256,
                                  'valid_from':CHRISTMAS_START,'valid_until':CHRISTMAS_END,
                                  'weekday_trajectories':155,'weekend_trajectories':130,
                                  'warning':'Dec 31 and Jan 1 exceptional rows not marked; planned base schedule only.'},
            'exclusions':['Molins de Rei','Sant Feliu de Llobregat','Sant Joan Despi','Cornella'],
            'warning':'Planned timetable only; bank holidays and exceptional changes need separate verification.'}
