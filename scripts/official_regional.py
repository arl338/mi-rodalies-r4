"""Directly read official R11, R15 and R16 printed station times, no interpolation.

This is deliberately partial coverage of the published tables. Original PDF
row identities and line metadata remain attached to all generated services.
"""
import json
from datetime import datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
from service_calendar import is_verified_holiday

REFERENCE=Path(__file__).resolve().parents[1]/'data/reference/official_regional_verified.json'
TZ=ZoneInfo('Europe/Madrid')
COUNTS={'R11':12,'R13':4,'R14':1,'R15':14,'R16':8}
# Temporary R11 PDF, page 2 (Barcelona Sants -> Portbou), explicitly labels
# Saturday/Sunday/holidays and uses salmon for non-Sunday/non-holiday trains.
# Full station/time sequence (28 cells per row) independently matched the
# existing reference for these trains; all four are unmarked in the PDF.
CHRISTMAS_R11_SOURCE = 'https://rodalies.gencat.cat/web/.content/01_Actualitat/2026/12_17_Reduccio_Nadal/R11_2026-A3-a-partir-22-12-26-NADAL.pdf'
CHRISTMAS_R11_SHA256 = '001b23f32a04920a8db0352c91e7392a175315fcd992952a9b24f9176f7c5786'
CHRISTMAS_R11_HOLIDAY_TRAINS = frozenset({'15906','15910','15914','15918'})
CHRISTMAS_R11_PERIOD = ('2026-12-22','2027-01-06')

def load_reference(path=REFERENCE):
    doc=json.loads(Path(path).read_text(encoding='utf8'))
    if doc.get('schema')!=1 or set(doc.get('sources',{}))!=set(COUNTS):
        raise ValueError('Regional official source manifest invalid')
    counts={line:0 for line in COUNTS}
    identities=set()
    for item in doc.get('services',[]):
        line,cal,num=item['line'],item['calendar'],item['train_number']
        if line not in COUNTS or cal not in ('weekday','weekend','daily') or not num.isdigit():
            raise ValueError('Unknown regional line or calendar')
        identity=(line,cal,num)
        if identity in identities:raise ValueError('Duplicate published regional train')
        identities.add(identity)
        calls=item['stops']
        if len(calls)<2:raise ValueError('Truncated regional timetable row')
        if len({code for code,_ in calls})!=len(calls):
            raise ValueError('Repeated station in official regional train')
        if any(not isinstance(code,str) or not (code.startswith('ref:') or (len(code)==5 and code.isdigit())) or
               not isinstance(m,int) or m<0 or m>=1440 for code,m in calls):
            raise ValueError('Bad regional station or clock value')
        if any(calls[i][1]>=calls[i+1][1] for i in range(len(calls)-1)):
            raise ValueError('Non-monotone official regional timetable row')
        counts[line]+=1
    if counts!=COUNTS:raise ValueError('Official regional source changed: '+str(counts))
    return doc

def materialize_day(day,document):
    holiday=is_verified_holiday(day)
    mode='weekend' if day.weekday()>=5 or holiday else 'weekday'
    christmas_period=CHRISTMAS_R11_PERIOD[0] <= day.isoformat() <= CHRISTMAS_R11_PERIOD[1]
    anchor=datetime.combine(day,time.min,tzinfo=TZ)
    out=[]
    for item in document['services']:
        # Except for the four explicitly verified R11 rows, regional holiday
        # operation remains unknown. Do not equate missing PDF rows to no service.
        confirmed_r11 = christmas_period and item['line']=='R11' and item['calendar']=='weekend' and item['train_number'] in CHRISTMAS_R11_HOLIDAY_TRAINS
        if holiday and not confirmed_r11:continue
        # 15902 is explicitly Saturday-only (not Sundays/public holidays).
        if christmas_period and day.weekday()==6 and item['line']=='R11' and item['train_number']=='15902':continue
        if item['calendar'] not in (mode,'daily'):continue
        calls=[]
        for code,minute in item['stops']:
            ts=int((anchor+timedelta(minutes=minute)).timestamp())
            calls.append([code,ts,ts])
        out.append({'id':'pdf-regional-'+item['line'].lower()+'-'+item['train_number']+'-'+day.isoformat(),
                    'n':item['train_number'],'l':item['line'],'src':'official-regional-pdf',
                    'dest':calls[-1][0], 's':calls,
                    'scope':item.get('segment', 'Published verified station-time cells; service may continue beyond source row')})
        if holiday and confirmed_r11:
            out[-1]['source_url']=CHRISTMAS_R11_SOURCE
            out[-1]['source_sha256']=CHRISTMAS_R11_SHA256
    return out

def duplicate(candidate,existing):
    if candidate['l']!=existing.get('l'):return False
    n=existing.get('n')
    if n and n.isdigit() and candidate['n']!=n:return False
    pub={s[0]:s[2] for s in candidate['s']}
    return sum(code in pub and abs(pub[code]-dep)<=60
               for code,_a,dep in existing.get('s',[]))>=2

def supplement_day(day, existing, document):
    out=[]
    for row in materialize_day(day,document):
        if not any(duplicate(row,old) for old in existing+out):
            out.append(row)
    return out
