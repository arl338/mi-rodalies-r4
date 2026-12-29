#!/usr/bin/env python3
"""Publish planned timetable coverage by Madrid civil date, line and station.

Counts describe *the generated batch*, not live operation or exhaustive source
coverage. Incoming/outgoing are arrival/departure opportunities, not geographic
directions. Raw GTFS records and external sampled comparisons stay distinct.
"""
from __future__ import annotations
import argparse
import json
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

TZ = ZoneInfo('Europe/Madrid')
GTFS = {'cer', 'md'}
MODES = {'rail', 'bus', 'unknown'}

def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))

def stamp(value):
    d = datetime.fromisoformat(value)
    if d.tzinfo is None:
        raise ValueError('Missing timezone in quality evidence timestamp')
    return d

def quality(sources):
    if not sources: return 'no_published_calls'
    gtfs = any(x in GTFS for x in sources)
    pdf = any(x.startswith('official-') for x in sources)
    if gtfs and pdf: return 'gtfs_and_source_reference_present'
    if gtfs: return 'gtfs_only'
    if pdf: return 'reference_only'
    return 'other_source_only'

def counter():
    return {'incoming': 0, 'outgoing': 0, 'calls': 0,
            'modes': Counter(), 'sources': Counter()}

def coverage(path: Path, comparison: Path | None = None, now: datetime | None = None, realtime: Path | None = None):
    catalog = load(path / 'catalog.json')
    checked = now or datetime.now(TZ)
    if checked.tzinfo is None: raise ValueError('Quality check time must be timezone aware')
    checked = checked.astimezone(TZ)
    generated = stamp(catalog['generated_at'])
    if checked < generated: raise ValueError('Quality check precedes catalog generation')
    start,end = map(date.fromisoformat,(catalog['coverage_start'],catalog['coverage_end']))
    if end < start: raise ValueError('Invalid quality coverage dates')
    days = [(start+timedelta(days=i)).isoformat() for i in range((end-start).days+1)]
    # The prior service date is required to count overnight departures/arrivals.
    service_dates = [(start-timedelta(days=1)).isoformat(),*days]
    published = sorted(p.stem for p in path.glob('20??-??-??.json'))
    if published != service_dates: raise ValueError('Missing or extra daily timetable files')
    lines = {l['id']:l for l in catalog['lines']}
    stations = {s['id']:s for s in catalog['stations']}
    if len(lines)!=len(catalog['lines']) or len(stations)!=len(catalog['stations']):
        raise ValueError('Duplicate catalog line/station IDs')
    raw = load(path / 'source_audit.json')
    sha = catalog.get('source_quality',{}).get('source_sha256')
    if not sha or raw.get('gtfs_sha256') != sha:
        raise ValueError('Raw GTFS audit SHA does not match the catalog')
    raw_checked = stamp(raw['generated_at'])
    if raw_checked > checked: raise ValueError('Future GTFS source audit timestamp')
    if raw['date_start'] > service_dates[0] or raw['date_end'] < days[-1]:
        raise ValueError('Raw GTFS audit does not cover the generated batch')
    events = defaultdict(counter)
    service_counts = defaultdict(Counter)
    service_modes = defaultdict(Counter)
    service_sources = defaultdict(Counter)
    member = defaultdict(set)
    reference = defaultdict(set)
    for sid,s in stations.items():
        for line in s.get('reference_lines',[]):
            if line not in lines: raise ValueError('Uncatalogued reference line '+line)
            member[line].add(sid)
            reference[line].add(sid)
    for day in service_dates:
        doc = load(path / (day+'.json'))
        if doc['day'] != day or doc['batch_id'] != catalog['batch_id'] or doc['schema']!=2:
            raise ValueError('Mixed or invalid daily batch: '+day)
        for trip in doc['trains']:
            line,src,mode,calls = trip['l'],trip.get('src','unspecified'),trip.get('mode','unknown'),trip['s']
            if line not in lines or mode not in MODES or len(calls)<2:
                raise ValueError('Invalid train in coverage report')
            if day in days:
                service_counts[line][day]+=1
                service_modes[line,day][mode]+=1
                service_sources[line,day][src]+=1
            for i,(sid,arr,dep) in enumerate(calls):
                if sid not in stations or arr>dep or (i and arr<calls[i-1][2]):
                    raise ValueError('Invalid chronological/station call in quality batch')
                member[line].add(sid)
                # Same call counts once per civil day; dwell across midnight
                # produces an arrival day and a departure day independently.
                arrday=datetime.fromtimestamp(arr,TZ).date().isoformat()
                depday=datetime.fromtimestamp(dep,TZ).date().isoformat()
                incoming=arrday if i>0 else None
                outgoing=depday if i+1<len(calls) else None
                for localday in {incoming,outgoing}-{None}:
                    if localday not in days: continue
                    item=events[line,sid,localday]
                    item['incoming']+=localday==incoming
                    item['outgoing']+=localday==outgoing
                    item['calls']+=1
                    item['modes'][mode]+=1
                    item['sources'][src]+=1
    compare=None
    if comparison is not None and comparison.exists():
        compare=load(comparison)
        if (compare.get('schema')!=1 or compare.get('batch_id')!=catalog['batch_id']
                or compare.get('date')!=start.isoformat()):
            raise ValueError('Comparison report does not match current batch/date')
        if stamp(compare['checked_at'])>checked: raise ValueError('Future comparison timestamp')
    elif comparison is not None:
        raise ValueError('Expected comparison report is missing')
    realtime_state={'status':'not_run'}
    if realtime is not None:
        snapshot=load(realtime)
        if snapshot.get('schema')!=1 or snapshot.get('batch_id')!=catalog['batch_id'] or snapshot.get('fixture'):
            raise ValueError('Realtime diagnostic snapshot has a mixed batch or synthetic source')
        if stamp(snapshot['generated_at'])>checked:raise ValueError('Future realtime diagnostic timestamp')
        if set(snapshot.get('feeds',{}))!={'positions','updates','alerts'}:
            raise ValueError('Realtime diagnostic source metadata missing')
        realtime_state={'status':'diagnostic_capture_only','generated_at':snapshot['generated_at'],
            'feeds':{key:{k:v for k,v in feed.items() if k!='payload'} for key,feed in snapshot['feeds'].items()},
            'file':'realtime.json','note':'Freshness at capture is historical; not current live availability.'}
    compare_lines={x['line']:x for x in compare.get('lines',[])} if compare else {}
    if compare and (set(compare_lines)!=set(lines) or len(compare_lines)!=len(compare.get('lines',[]))):
        raise ValueError('Comparison report omits or duplicates catalog lines')
    reports={}
    summary=Counter()
    for line in lines:
        day_rows={}
        station_rows={}
        for sid in sorted(member[line]):
            records={}
            for day in days:
                event=events[line,sid,day]
                records[day]={**event,'quality':quality(event['sources'])}
                if sid in reference[line]:
                    summary['reference_station_days']+=1
                    summary['reference_station_days_with_calls']+=bool(event['calls'])
            station_rows[sid]={'name':stations[sid]['name'],'reference_station':sid in reference[line],'days':records}
        for day in days:
            station_counts={sid:events[line,sid,day]['calls'] for sid in member[line]}
            with_calls=[sid for sid,n in station_counts.items() if n]
            missing=sorted(reference[line]-set(with_calls))
            event_sources=Counter(); event_modes=Counter()
            for sid in with_calls:
                event_sources.update(events[line,sid,day]['sources'])
                event_modes.update(events[line,sid,day]['modes'])
            raw_day=raw.get('by_line',{}).get(line,{}).get('by_date',{}).get(day)
            if raw_day is None:
                raw_day={'status':'no_explicit_raw_line_records'}
                if line in ('R2N','R2S'):
                    raw_day['generic_line']='R2' # do not allocate raw generic trips to branches
            else:
                raw_day={**raw_day,'status':'audited_raw_gtfs'}
            day_rows[day]={'planned_services':service_counts[line][day],
                'station_calls':sum(station_counts.values()),
                'stations_with_calls':len(with_calls),
                'reference_stations':len(reference[line]),
                'reference_stations_with_calls':len(reference[line])-len(missing),
                'missing_station_ids':missing,'quality':quality(event_sources),
                'modes':dict(service_modes[line,day]),'sources':dict(service_sources[line,day]),
                'raw_gtfs':raw_day}
            summary['line_days']+=1
            summary['line_days_with_calls']+=bool(with_calls)
            summary['planned_services']+=service_counts[line][day]
            summary['station_calls']+=sum(station_counts.values())
        reports[line]={'days':day_rows,'stations':station_rows}
        if compare and line in compare_lines:
            # Keep sampled comparison evidence separate from coverage presence.
            reports[line]['comparison']=compare_lines[line]
    gtfs_state='audited_current_madrid_day' if raw_checked.astimezone(TZ).date()==checked.date() else 'audit_older_than_current_madrid_day'
    reference_states={r['source']:{**r,'state':'review_due' if r.get('review_due') else 'review_not_due'} for r in catalog.get('document_review',[])}
    result={'schema':1,'batch_id':catalog['batch_id'],'generated_at':catalog['generated_at'],
        'checked_at':checked.isoformat(),'date_start':start.isoformat(),'date_end':end.isoformat(),
        'scope':'planned_timetable_only','summary':dict(summary),'lines':reports,
        'source_states':{'gtfs':{'state':gtfs_state,'archive_sha256':sha,'audit_checked_at':raw['generated_at'],
            'source_url':raw.get('source'),'date_start':raw['date_start'],'date_end':raw['date_end'],
            'publisher_update_time':None,'note':'Archive audited at this time; publisher update time not established.'},
            'official_documents':reference_states,'pdf_validity':catalog.get('pdf_validity',{}),'normalization':catalog.get('normalization',{}),'input_provenance':catalog.get('input_provenance',{}),
            'realtime_diagnostic':realtime_state,
            'catalog_state':'generated_current_madrid_day' if generated.astimezone(TZ).date()==checked.date() else 'older_than_current_madrid_day'},
        'comparison':{'status':'sampled_comparison_checked' if compare.get('external_fetch_attempted') else 'offline_comparison_checked','date':compare['date'],'checked_at':compare['checked_at'],
            'source_lineage':compare.get('source_lineage'),'summary':compare.get('summary',{}),
            'external_fetch_attempted':compare.get('external_fetch_attempted',False),
            'file':'schedule_comparison.json'} if compare else {'status':'not_run'},
        'notes':['Incoming/outgoing are arrivals/departures, not geographic route directions.',
                 'Station counts use Madrid civil date including the previous service-day file; line planned_services counts GTFS service date.',
                 'GTFS and PDF presence is not corroboration of individual trains or independent evidence of actual operation.',
                 'No published calls is unknown coverage, not a cancellation or a closed station.',
                 'Bus, rail and unknown modes are separate; do not infer mode from line or timetable.',
                 'External comparison is sampled and may share publication lineage; availability is not actual circulation.']}
    validate_quality(result,catalog)
    return result

def validate_quality(report,catalog):
    if report.get('schema')!=1 or report.get('batch_id')!=catalog['batch_id'] or report.get('generated_at')!=catalog['generated_at']:
        raise ValueError('Quality metadata belongs to a different batch')
    if report.get('date_start')!=catalog['coverage_start'] or report.get('date_end')!=catalog['coverage_end']:
        raise ValueError('Quality date range mismatch')
    if set(report['lines'])!={x['id'] for x in catalog['lines']}:
        raise ValueError('Quality report missing a line')
    if report.get('source_states',{}).get('gtfs',{}).get('archive_sha256')!=catalog.get('source_quality',{}).get('source_sha256'):
        raise ValueError('Quality raw audit SHA mismatch')
    # Integrity gate, not a completeness or operational-freshness guarantee.
    dates=set((date.fromisoformat(catalog['coverage_start'])+timedelta(days=i)).isoformat()
        for i in range((date.fromisoformat(catalog['coverage_end'])-date.fromisoformat(catalog['coverage_start'])).days+1))
    references=defaultdict(set)
    for s in catalog.get('stations',[]):
        for line in s.get('reference_lines',[]): references[line].add(s['id'])
    total=Counter()
    for line,row in report['lines'].items():
        if set(row['days'])!=dates or not references[line].issubset(row['stations']):
            raise ValueError('Quality dates or reference stations missing: '+line)
        for station,s in row['stations'].items():
            if set(s['days'])!=dates: raise ValueError('Quality station dates missing: '+line+' '+station)
            for d,entry in s['days'].items():
                calls=entry['calls']
                if (not all(isinstance(entry[k],int) and entry[k]>=0 for k in ('calls','incoming','outgoing'))
                    or max(entry['incoming'],entry['outgoing'])>calls or calls>entry['incoming']+entry['outgoing']
                    or sum(entry['modes'].values())!=calls or sum(entry['sources'].values())!=calls
                    or entry['quality']!=quality(entry['sources'])):
                    raise ValueError('Invalid station quality counts: '+line+' '+station+' '+d)
        for d,entry in row['days'].items():
            station_entries={s:v['days'][d] for s,v in row['stations'].items()}
            missing=sorted(s for s in references[line] if not station_entries[s]['calls'])
            if (entry['station_calls']!=sum(s['calls'] for s in station_entries.values())
                or entry['stations_with_calls']!=sum(bool(s['calls']) for s in station_entries.values())
                or entry['missing_station_ids']!=missing
                or entry['planned_services']!=sum(entry['sources'].values())
                or entry['planned_services']!=sum(entry['modes'].values())):
                raise ValueError('Invalid line-day quality counts: '+line+' '+d)
            total['station_calls']+=entry['station_calls'];total['planned_services']+=entry['planned_services']
    if any(report['summary'].get(k)!=n for k,n in total.items()):
        raise ValueError('Quality summary counts inconsistent')
    return True

def compare_quality(previous, current):
    """Detect loss of visibility on overlapping civil dates; not service loss.

    This is advisory because a legitimate timetable or disruption can change
    the expected number of published services. Structural validation and the
    existing catastrophic catalog guard remain hard publication gates.
    """
    if previous.get('schema')!=1 or not isinstance(previous.get('lines'),dict):
        return []
    warnings=[]
    for line,row in current['lines'].items():
        old=previous['lines'].get(line,{})
        for day,new_day in row['days'].items():
            previous_day=old.get('days',{}).get(day)
            if not previous_day:continue
            old_visible={sid for sid,rec in old.get('stations',{}).items()
                if rec.get('reference_station') and rec.get('days',{}).get(day,{}).get('calls',0)>0}
            lost=sorted(old_visible & set(new_day.get('missing_station_ids',[])))
            old_count=previous_day.get('planned_services',0);new_count=new_day['planned_services']
            if lost or (isinstance(old_count,int) and old_count>=10 and new_count < old_count*0.60):
                warnings.append({'line':line,'date':day,'lost_published_station_ids':lost,
                    'previous_planned_services':old_count,'current_planned_services':new_count,
                    'status':'coverage_change_requires_source_review'})
    return warnings


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--out',type=Path,default=Path('data/v2'))
    ap.add_argument('--comparison',type=Path)
    ap.add_argument('--realtime',type=Path)
    ap.add_argument('--previous-quality',type=Path)
    ap.add_argument('--validate-only',action='store_true')
    args=ap.parse_args()
    if args.validate_only:
        validate_quality(load(args.out/'quality.json'),load(args.out/'catalog.json'))
        print('QUALITY REPORT: verified batch, date and coverage consistency');return
    report=coverage(args.out,args.comparison,realtime=args.realtime)
    if args.previous_quality and args.previous_quality.exists():
        try:
            report['coverage_changes']=compare_quality(load(args.previous_quality),report)
        except (ValueError,TypeError,KeyError,OSError) as exc:
            report['coverage_changes']=[]
            report['coverage_change_status']='previous_quality_not_verifiable'
            print('::warning title=QUALITY BASELINE::Previous quality baseline could not be verified:',str(exc)[:160])
        for warning in report['coverage_changes']:
            print('::warning title=QUALITY COVERAGE CHANGE::',warning['line'],warning['date'],
                  warning['previous_planned_services'],'->',warning['current_planned_services'],
                  'reference stations now without calls:',','.join(warning['lost_published_station_ids']))
    destination=args.out/'quality.json'
    temp=destination.with_suffix('.tmp')
    temp.write_text(json.dumps(report,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    temp.replace(destination)
    print('QUALITY REPORT:',len(report['lines']),'lines;',report['summary'],'bytes',destination.stat().st_size)

if __name__=='__main__':main()
