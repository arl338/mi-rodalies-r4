#!/usr/bin/env python3
"""Audit original Renfe GTFS stop_times before any line/station corrections."""
import json, io, zipfile, hashlib, argparse
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
import build_network as B

def audit_calendar(calendar, exceptions, trips, routes, requested, valid):
    """Independent strict GTFS YYYYMMDD calendar evaluation, without B.service_days."""
    def parse(value):
        try:
            return datetime.strptime(str(value).strip(), "%Y%m%d").date()
        except (ValueError, TypeError):
            return None
    weekdays = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
    weights = Counter()
    for trip in trips:
        line = B.infer_line(trip, routes.get(trip.get("route_id"), {}))
        if line:
            weights[(str(trip.get("service_id") or "").strip(), line)] += 1
    relevant = {sid for sid, line in weights}
    report = {}
    for day in requested:
        covered = set()
        weekly = set()
        added = set()
        removed = set()
        invalid = set()
        for row in calendar:
            sid = str(row.get("service_id") or "").strip()
            start, end = parse(row.get("start_date")), parse(row.get("end_date"))
            if sid in relevant and start and end and start <= day <= end and all(str(row.get(w) or '').strip() in ('0','1') for w in weekdays):
                covered.add(sid)
                if str(row.get(weekdays[day.weekday()]) or "").strip() == "1":
                    weekly.add(sid)
        for row in exceptions:
            sid = str(row.get("service_id") or "").strip()
            if sid in relevant and parse(row.get("date")) == day:
                kind = str(row.get("exception_type") or "").strip()
                if kind == "1":
                    added.add(sid)
                elif kind == "2":
                    removed.add(sid)
                else:
                    invalid.add(sid)
        active = (weekly | added) - removed - invalid
        generator = {sid for sid in relevant if day in valid.get(sid, set())}
        by_line = defaultdict(Counter)
        for (sid, line), count in weights.items():
            for label, group in (("within_date_range", covered), ("weekly_enabled", weekly),
                                 ("exception_added", added), ("exception_removed", removed),
                                 ("independent_active", active), ("generator_active", generator)):
                by_line[line][label] += count if sid in group else 0
        report[str(day)] = {
            "by_line": {line: dict(counts) for line, counts in by_line.items()},
            "independent_only_service_ids": sorted(active - generator),
            "generator_only_service_ids": sorted(generator - active),
            "conflicting_exception_service_ids": sorted(added & removed),
            "invalid_exception_service_ids":sorted(invalid),
        }
    return report

def analyze(raw,days=14,base=None):
    base=base or datetime.now(B.TZ).date()
    requested=[base+timedelta(days=i) for i in range(-1,days)]
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        routes=B.unique_id_index(B.load(z,'routes.txt'),'route_id')
        trips=B.load(z,'trips.txt')
        B.unique_id_index(trips,'trip_id')
        calendar=B.load_optional(z,'calendar.txt')
        exceptions=B.load_optional(z,'calendar_dates.txt')
        valid=B.service_days(calendar,exceptions,requested)
        calendar_audit=audit_calendar(calendar,exceptions,trips,routes,requested,valid)
        selected={t['trip_id']:(B.infer_line(t,routes.get(t.get('route_id'),{})),t) for t in trips if valid.get(t.get('service_id'))}
        selected={k:v for k,v in selected.items() if v[0]}
        stops=B.unique_id_index(B.load(z,'stops.txt'),'stop_id')
        mode_by_tid={tid:B.route_mode(routes.get(t.get('route_id'),{})) for tid,(_,t) in selected.items()}
        raw_counts=Counter();kept_counts=Counter();discarded=Counter();sample=defaultdict(list)
        with B.txt(z,'stop_times.txt') as f:
            for row in B.normalized_csv_rows(f,'stop_times.txt'):
                tid=row.get('trip_id')
                if tid not in selected:continue
                raw_counts[tid]+=1
                sid=row.get('stop_id');stop=stops.get(sid)
                if not stop:discarded['unknown_stop']+=1;continue
                if stop.get('parent_station') in stops:stop=stops[stop['parent_station']]
                if not B.valid_line_stop(B.stop_key(stop.get('stop_id')),stop,selected[tid][0]):discarded['outside_catalonia']+=1;continue
                if B.hms(row.get('arrival_time')) is None and B.hms(row.get('departure_time')) is None:
                    discarded['invalid_time']+=1;continue
                try:int(row.get('stop_sequence') or 0)
                except (ValueError,TypeError):discarded['invalid_sequence']+=1;continue
                kept_counts[tid]+=1
                if len(sample[tid])<12:
                    sample[tid].append([sid,stop.get('stop_name'),row.get('arrival_time')])
        lines={}
        for line in B.LINES:
            ids=[tid for tid,(l,_) in selected.items() if l==line]
            if not ids:continue
            two=[tid for tid in ids if kept_counts[tid]==2]
            snippets=([tid for tid in two if raw_counts[tid]>2][:3]+
                      [tid for tid in two if raw_counts[tid]==2][:3])
            daily = {}
            for day in requested:
                active = [tid for tid in ids if day in valid[selected[tid][1]['service_id']]]
                daily[str(day)] = {
                    'active_trip_ids': len(active),
                    'active_by_mode':dict(Counter(mode_by_tid[tid] for tid in active)),
                    'usable_by_mode':dict(Counter(mode_by_tid[tid] for tid in active if kept_counts[tid]>=2)),
                    'raw_two_stop_trips': sum(raw_counts[tid] == 2 for tid in active),
                    'usable_two_stop_trips': sum(kept_counts[tid] == 2 for tid in active),
                    'fewer_than_two_usable_stops': sum(kept_counts[tid] < 2 for tid in active),
                    'at_least_two_usable_stops': sum(kept_counts[tid] >= 2 for tid in active),
                }
            lines[line]={
                'by_date': daily,
                'active_trip_ids':len(ids),
                'active_by_mode':dict(Counter(mode_by_tid[tid] for tid in ids)),
                'usable_by_mode':dict(Counter(mode_by_tid[tid] for tid in ids if kept_counts[tid]>=2)),
                'raw_two_stop_trips':sum(raw_counts[tid]==2 for tid in ids),
                'usable_two_stop_trips':len(two),
                'trips_with_removed_stops':sum(raw_counts[tid]>kept_counts[tid] for tid in ids),
                'trips_without_raw_stops':sum(raw_counts[tid]==0 for tid in ids),
                'trips_with_fewer_than_two_usable_stops':sum(kept_counts[tid]<2 for tid in ids),
                'distribution':dict(Counter(kept_counts[tid] for tid in ids)),
                'samples':[{'trip_id':tid,'raw_stop_times':raw_counts[tid],
                            'usable_stop_times':kept_counts[tid],
                            'original_stops':sample.get(tid,[])} for tid in snippets]
            }
    return {'schema':1,'source':B.CERCANIAS,'gtfs_sha256':hashlib.sha256(raw).hexdigest(),
            'generated_at':datetime.now(B.TZ).isoformat(),'date_start':str(requested[0]),
            'date_end':str(requested[-1]),'discarded_stop_times':dict(discarded),
            'calendar_audit':calendar_audit,'by_line':lines,'note':'La auditoría compara stop_times original con el filtrado. Nunca reconstruye horarios.'}

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--days',type=int,default=14)
    ap.add_argument('--out',default='data/v2/source_audit.json')
    ap.add_argument('--zip')
    ap.add_argument('--date',type=date.fromisoformat)
    args=ap.parse_args()
    raw=Path(args.zip).read_bytes() if args.zip else B.download(B.CERCANIAS)
    report=analyze(raw,args.days,args.date)
    out=Path(args.out);out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf8')
    print('AUDITORIA FUENTE ZIP SHA256',report['gtfs_sha256'],flush=True)
    for key,value in report['by_line'].items():
        print('AUDITORIA',key,'trips',value['active_trip_ids'],
              'raw2',value['raw_two_stop_trips'],
              'usable2',value['usable_two_stop_trips'],
              'removed',value['trips_with_removed_stops'],flush=True)
