#!/usr/bin/env python3
"""Read-only, dated planned-schedule contrast; never changes passenger timetables.

Renfe GTFS trips already validated by build_network are the baseline; official
Generalitat printed cells are independently materialized from local reviewed
references, not from already merged output. Trenalia is a secondary view of
Renfe's data, not independent corroboration. Its OD endpoint proves neither
intermediate station identity nor operation; unsupported rows remain explicit.
"""
from __future__ import annotations
import argparse
from collections import Counter, defaultdict
from datetime import date, datetime, timezone
import json
from pathlib import Path
import re
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo
import official_r1, official_r2, official_r4, official_rl3, official_regional, official_supplement
from reference_stations import resolve_reference_codes
from pdf_validity import reference_state

ROOT=Path(__file__).resolve().parents[1]
TZ=ZoneInfo("Europe/Madrid")
PROBES=ROOT/'data/reference/schedule_comparison_probes.json'
GTFS_SOURCES={'cer','md'}
API='https://trenalia.org/api/v1/timetable'
R2={'R2','R2N','R2S'}
CERC=re.compile(r'^Cercan[ií]as\s+(R2N|R2S|RG1|RT1|RT2|RL3|RL4|R1[134567]|R[123478])$',re.I)
NUMBER=re.compile(r'^\d{1,8}$')
TOLERANCE=120

def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))

def number(val):
    s=str(val or '')
    return str(int(s)) if NUMBER.fullmatch(s) else ''

def station(val):
    s=str(val or '')
    return s.zfill(5) if s.isdigit() and len(s)<=5 else s

def trip_number(t):
    return number(t.get('n'))

def trip_interval(t,from_code,to_code):
    calls=t['s']
    # Duplicate loop stations are not admitted by the current builder; keep
    # ambiguous repeated origins/destinations out of comparisons.
    a=[i for i,x in enumerate(calls) if x[0]==from_code]
    b=[i for i,x in enumerate(calls) if x[0]==to_code]
    if len(a)!=1 or len(b)!=1 or a[0]>=b[0]:return None
    i,j=a[0],b[0]
    return calls[i][2],calls[j][1],j-i-1

def call_compare(pdf,gtfs,require_number=True):
    """Require every printed call, in order, and clock agreement ≤2 minutes.
    Distinguish an exact whole station list from a verified segment/subset.
    A candidate never becomes evidence for omitted intermediate calls.
    """
    if pdf['l']!=gtfs['l'] or gtfs.get('mode')!='rail': return None
    if require_number and trip_number(pdf) and trip_number(pdf)!=trip_number(gtfs):return None
    calls=gtfs['s']; loc={s[0]:i for i,s in enumerate(calls)}
    expected=pdf['s']
    if len(loc)!=len(calls) or any(x[0] not in loc for x in expected):return None
    idx=[loc[x[0]] for x in expected]
    if any(a>=b for a,b in zip(idx,idx[1:])):return None
    delta=[min(abs(stamp-calls[i][1]),abs(stamp-calls[i][2])) for (_c,_a,stamp),i in zip(expected,idx)]
    if not delta or max(delta)>TOLERANCE:return None
    return {'whole_station_list':len(expected)==len(calls),
            'exact_printed_calls':sum(d==0 for d in delta),
            'max_delta_seconds':max(delta),'cells':len(delta)}

def official_rows(day, reference_code_aliases=None, hashes=None):
    result=defaultdict(list); metadata={}
    # These materializers deliberately represent only previously reviewed
    # cells; most ordinary references have no asserted end-of-validity date.
    # Do not claim current PDF completeness or freshness from local references.
    groups=[(official_r1,['R1']),(official_r2,['R2N','R2S']),
            (official_r4,['R4']),(official_rl3,['RL3']),
            (official_regional,list(official_regional.COUNTS)),
            (official_supplement,list(official_supplement.LINES))]
    for module,lines in groups:
        try:
            ref=module.load_reference()
            if module is official_regional:
                ref=resolve_reference_codes(ref, reference_code_aliases or {})
            rows=module.materialize_day(day,ref)
            for row in rows:
                if hashes is None or reference_state(row['l'],day,hashes,row)['state']=='pdf_fingerprint_verified':
                    result[row['l']].append(row)
            for line in lines:
                meta=ref.get('sources',{}).get(line,{})
                if isinstance(meta,str):meta={'source':meta}
                bounded=line in ('R2N','R2S')
                if line=='R1' and official_r1.christmas_period(day):
                    meta={'source':official_r1.CHRISTMAS_SOURCE,
                          'valid_from':official_r1.CHRISTMAS_START,'valid_through':official_r1.CHRISTMAS_END,
                          'document_sha256':official_r1.CHRISTMAS_SHA256};bounded=True
                elif bounded:
                    meta={k:ref.get(k) for k in ('source','valid_from','valid_through','document_sha256')}
                else:
                    meta={'source':ref.get('source') or meta.get('source') or meta.get('url'),
                          'reference_file':str(module.REFERENCE.relative_to(ROOT))}
                metadata[line]={'status':'reviewed_dated_cells' if bounded and rows else
                    ('outside_validity' if bounded else 'reviewed_partial_template_not_date_reverified'),
                    'reference':meta}
                if hashes is not None:
                    # For a shared PDF, verify the scope of every row. Without
                    # a current reviewed fingerprint its historical cells do
                    # not count as present-day official corroboration.
                    state=reference_state(line,day,hashes)
                    count=sum(1 for row in rows if row['l']==line)
                    active=len(result[line])
                    metadata[line]['fingerprint_review']=state
                    metadata[line]['historical_or_pending_rows']=count-active
                    if count and active==0:
                        metadata[line]['status']=state['state']
                    elif active:
                        metadata[line]['status']='reviewed_current_fingerprint_partial_cells' if active<count else 'reviewed_current_fingerprint_cells'
        except Exception as exc:
            for line in lines:metadata[line]={'status':'reference_error','error':type(exc).__name__}
    return result,metadata

def compare_official(rows,trains,meta):
    station_counts=defaultdict(Counter); directions=defaultdict(Counter); direction_calls=defaultdict(lambda:defaultdict(Counter))
    matches=[]
    for row in rows:
        possible=[]
        for t in trains:
            m=call_compare(row,t)
            if m:possible.append((t,m))
        matches.append((row,possible))
    use=Counter(t['id'] for _,poss in matches for t,m in poss)
    outcome=Counter(); details=[]
    for row,possible in matches:
        origin,dest=row['s'][0][0],row['s'][-1][0]
        d=directions[(origin,dest)]
        good=len(possible)==1 and use[possible[0][0]['id']]==1
        status='matched' if good else ('ambiguous' if possible else 'unmatched')
        outcome[status]+=1;d[status]+=1
        d['reference_calls']+=len(row['s'])
        for code,*_ in row['s']:
            station_counts[code]['reference_calls']+=1
            station_counts[code][status+'_calls']+=1
            direction_calls[(origin,dest)][code]['reference_calls']+=1
            direction_calls[(origin,dest)][code][status+'_calls']+=1
        if good:
            t,m=possible[0]
            outcome['matched_cells']+=m['cells']
            outcome['exact_printed_cells']+=m['exact_printed_calls']
            outcome['full_row_matches']+=int(m['whole_station_list'])
            outcome['matched_segments']+=int(not m['whole_station_list'])
        else:
            # A printed train number can change after a timetable publication.
            # Show clock/call agreement separately; never count it as an identity match.
            renumbered=[(t,m) for t in trains if trip_number(row) and trip_number(t)!=trip_number(row)
                        and (m:=call_compare(row,t,require_number=False))]
            same_num=[t for t in trains if trip_number(row) and trip_number(row)==trip_number(t)]
            reason=('different_number_same_printed_calls' if len(renumbered)==1 else
                    'ambiguous_number_change' if renumbered else
                    'same_number_different_calls_or_clock_or_mode' if same_num else
                    'no_unique_ordered_call_match')
            outcome[reason]+=1
            details.append({'id':row['id'],'train_number':row.get('n'),'from':origin,'to':dest,
                            'status':status,'reason':reason,'candidate_count':len(possible),
                            'renumber_candidate':renumbered[0][0].get('n') if len(renumbered)==1 else None})
    return {**meta,'reference_rows':len(rows),'reference_calls':sum(len(r['s']) for r in rows),
            'full_row_matches':outcome['full_row_matches'],'matched_segments':outcome['matched_segments'],
            'matched_reference_rows':outcome['matched'],'unmatched_reference_rows':outcome['unmatched'],
            'ambiguous_reference_rows':outcome['ambiguous'],
            'different_number_same_printed_calls':outcome['different_number_same_printed_calls'],
            'same_number_different_calls_or_clock_or_mode':outcome['same_number_different_calls_or_clock_or_mode'],
            'matched_cells':outcome['matched_cells'],'exact_printed_cells':outcome['exact_printed_cells'],
            'station_calls':{k:dict(v) for k,v in sorted(station_counts.items())},
            'directions':[{'from':a,'to':b,**dict(v),'station_calls':{c:dict(n) for c,n in sorted(direction_calls[a,b].items())}} for (a,b),v in sorted(directions.items())],
            'unresolved':details}

def normalize_trenalia(payload,day,a,b):
    if (not isinstance(payload,dict) or payload.get('date')!=day.isoformat()
        or station((payload.get('from') or {}).get('code'))!=a
        or station((payload.get('to') or {}).get('code'))!=b
        or not isinstance(payload.get('trains'),list)):
        raise ValueError('Provider returned a different date/OD or invalid schema')
    total=payload.get('total')
    if not isinstance(total,int) or total<len(payload['trains']):raise ValueError('Invalid total')
    rows=[]; excluded=Counter()
    for r in payload['trains']:
        if not isinstance(r,dict):excluded['malformed']+=1;continue
        match=CERC.fullmatch(str(r.get('product','')))
        if r.get('feed')!='cercanias' or r.get('operator')!='Renfe Cercanías' or r.get('train') is not None or not match:
            excluded['unsupported_product_or_feed']+=1;continue
        dep,arr=r.get('depMs'),r.get('arrMs')
        if type(dep)!=int or type(arr)!=int or not 0<arr-dep<=21600000:
            excluded['malformed_clock']+=1;continue
        if datetime.fromtimestamp(dep/1000,TZ).date()!=day:
            excluded['different_departure_day']+=1;continue
        n=number(r.get('cercNum'))
        if not n:excluded['no_train_number']+=1;continue
        stops=r.get('stops')
        if type(stops)!=int or stops<0:
            excluded['invalid_intermediate_stop_count']+=1;continue
        rows.append({'line':match.group(1).upper(),'number':n,'departure':dep//1000,
                     'arrival':arr//1000,'intermediate_stop_count':stops})
    return rows,dict(excluded),total>len(payload['trains'])

def compare_trenalia_day(payload,day,a,b,line,all_trains):
    rows,excluded,truncated=normalize_trenalia(payload,day,a,b)
    intervals=[(t,trip_interval(t,a,b)) for t in all_trains]
    nonrail=[(t,v) for t,v in intervals if v and t.get('mode')!='rail' and t['l']==line]
    intervals=[(t,v) for t,v in intervals if v and t.get('mode')=='rail']
    relevant=[(t,v) for t,v in intervals if t['l']==line]
    relevant_rows=[r for r in rows if r['line']==line or (line in R2 and r['line']=='R2')]
    # For generic R2 provider data, only attribute a branch when a unique
    # GTFS identity at this OD supports it. Otherwise keep branch unassigned.
    by_num=defaultdict(list)
    for t,v in intervals:
        if t['l']==line or (line in R2 and t['l'] in R2):
            by_num[trip_number(t)].append((t,v))
    counts=Counter(); matched=set(); differences=[]
    for row in relevant_rows:
        candidates=by_num[row['number']]
        if len(candidates)!=1:
            nonrail_candidates=[t for t,v in nonrail if trip_number(t)==row['number']]
            status='ambiguous' if candidates else ('gtfs_nonrail_identity' if nonrail_candidates else ('generic_R2_unassigned' if line in R2 and row['line']=='R2' else 'provider_only_mode_unconfirmed'))
            counts[status]+=1
            differences.append({'number':row['number'],'status':status})
            continue
        t,v=candidates[0]
        if t['l']!=line:
            counts['other_verified_R2_branch']+=1;continue
        if t['id'] in matched:
            counts['provider_duplicate']+=1;continue
        matched.add(t['id'])
        dep,arr,stops=v
        if dep==row['departure'] and arr==row['arrival']:
            counts['exact_od_times']+=1
        else:
            counts['clock_discrepancy']+=1
            differences.append({'number':row['number'],'status':'clock_discrepancy',
                'departure_delta_seconds':row['departure']-dep,'arrival_delta_seconds':row['arrival']-arr})
        if stops==row['intermediate_stop_count']:counts['intermediate_count_equal']+=1
        else:
            counts['intermediate_count_discrepancy']+=1
            differences.append({'number':row['number'],'status':'intermediate_count_discrepancy',
                                'gtfs':stops,'trenalia':row['intermediate_stop_count']})
    missing=[t['n'] for t,v in relevant if t['id'] not in matched]
    return {'from':a,'to':b,'status':'truncated' if truncated else ('empty_response' if not payload['trains'] else ('no_supported_product' if not relevant_rows else 'compared')),
            'gtfs_rail_od_trips':len(relevant),'gtfs_nonrail_od_trips':len(nonrail),'provider_records':len(payload['trains']),
            'provider_supported_records':len(relevant_rows),'excluded':excluded,'counts':dict(counts),
            'gtfs_without_provider_match':len(missing),'gtfs_without_provider_numbers':missing,
            'differences':differences,'scope':'OD times and intermediate stop count only; no intermediate stop codes or observed service.'}

def get_payload(day,a,b,cache,fetch,deadline):
    path=cache/f'{day.isoformat()}-{a}-{b}.json' if cache else None
    if path and path.exists():return read(path),'fixture'
    if not fetch:return None,'not_run'
    if time.monotonic()>=deadline:return None,'time_budget_exhausted'
    query=urlencode({'from':a,'to':b,'date':day.isoformat(),'limit':400})
    req=Request(API+'?'+query,headers={'User-Agent':'MiRodalies scheduled-source diagnostics/1.0'})
    try:
        # Serial requests with bounded timeout and no retry storm.
        with urlopen(req,timeout=min(5,max(1,deadline-time.monotonic()))) as response:
            payload=json.loads(response.read(2*1024*1024))
        if path:
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_text(json.dumps(payload,ensure_ascii=False)+'\n',encoding='utf-8')
        return payload,'public_api'
    finally:time.sleep(.4)

def compare(data_dir,day,cache=None,fetch=False):
    catalog=read(data_dir/'catalog.json')
    data=read(data_dir/(day.isoformat()+'.json'))
    if data.get('day')!=day.isoformat() or data.get('batch_id')!=catalog.get('batch_id') or not isinstance(data.get('trains'),list):
        raise ValueError('Invalid or mixed-batch generated timetable')
    probes=read(PROBES)['pairs']
    if set(probes)!={x['id'] for x in catalog['lines']}:raise ValueError('Line inventory differs from probes')
    gtfs=[t for t in data['trains'] if t.get('src') in GTFS_SOURCES]
    previous=data_dir/((day.fromordinal(day.toordinal()-1)).isoformat()+'.json')
    # Trenalia uses calendar departure date rather than GTFS service day.
    # Include previous day's after-midnight OD; station/PDF reference uses
    # service date, as materialized by the official table.
    od_gtfs=gtfs[:]
    if previous.exists():
        p=read(previous)
        if p.get('batch_id')==catalog.get('batch_id'):
            od_gtfs.extend(t for t in p['trains'] if t.get('src') in GTFS_SOURCES)
    rows,meta=official_rows(day,catalog.get('network_reference',{}).get('reference_code_aliases',{}),(catalog.get('pdf_validity') or {}).get('hashes') if 'pdf_validity' in catalog else None)
    registry=read(ROOT/'data/reference/generalitat_lines.json')
    line_registry={item['id']:item for item in registry.get('lines',[])}
    results=[]; query_cache={}; deadline=time.monotonic()+80
    # Fair bounded sampling: query one direction on every line before the
    # reverse directions, with a rotating first line so a source slowdown
    # cannot consistently exclude the same end of the network.
    pairs=list(probes.values()); offset=day.toordinal()%len(pairs)
    pairs=pairs[offset:]+pairs[:offset]
    if fetch:
        for a,b in pairs+[p[::-1] for p in pairs]:
            if (a,b) in query_cache:continue
            try:query_cache[a,b]=get_payload(day,a,b,cache,fetch,deadline)
            except Exception as exc:query_cache[a,b]=(None,'unavailable_or_invalid:'+type(exc).__name__)
    for line,pair in probes.items():
        trains=[t for t in gtfs if t['l']==line]
        station_calls=defaultdict(Counter); directions=Counter(); direction_calls=defaultdict(Counter)
        for t in trains:
            mode=t.get('mode','unknown')
            for code,*_ in t['s']:station_calls[code][mode]+=1
            if len(t['s'])>=2:
                key=(t['s'][0][0],t['s'][-1][0],mode)
                directions[key]+=1
                direction_calls[key].update(x[0] for x in t['s'])
        expected={s['id'] for s in catalog['stations'] if line in s.get('reference_lines',[])}
        ref=compare_official(rows[line],trains,meta.get(line,{'status':'no_reviewed_printed_cells','reference':{'source':line_registry.get(line,{}).get('timetable_pdf'),'line_page':line_registry.get(line,{}).get('url')}}))
        comparisons=[]
        for a,b in (pair,pair[::-1]):
            try:
                if (a,b) not in query_cache:query_cache[a,b]=get_payload(day,a,b,cache,fetch,deadline)
                payload,source=query_cache[a,b]
                if payload is None:
                    status,_,error=source.partition(':')
                    comparisons.append({'from':a,'to':b,'status':status,**({'error':error} if error else {})});continue
                comparison=compare_trenalia_day(payload,day,a,b,line,
                    [t for t in od_gtfs if (v:=trip_interval(t,a,b)) and datetime.fromtimestamp(v[0],TZ).date()==day])
                comparisons.append({**comparison,'source':source})
            except Exception as exc:
                comparisons.append({'from':a,'to':b,'status':'unavailable_or_invalid','error':type(exc).__name__})
        results.append({'line':line,'gtfs':{'trips':len(trains),'calls':sum(len(t['s']) for t in trains),
            'trips_by_mode':dict(Counter(t.get('mode','unknown') for t in trains)),
            'station_codes':sorted(station_calls),'station_calls':{k:dict(v) for k,v in sorted(station_calls.items())},
            'reference_station_codes_without_gtfs_calls':sorted(expected-set(station_calls)),
            'directions':[{'from':a,'to':b,'mode':mode,'trips':n,'station_calls':dict(direction_calls[a,b,mode])} for (a,b,mode),n in sorted(directions.items())]},
            'generalitat':ref,'trenalia':{'directions':comparisons}})
    return {'schema':1,'date':day.isoformat(),'batch_id':catalog['batch_id'],
            'checked_at':datetime.now(timezone.utc).isoformat(),'external_fetch_attempted':bool(fetch),
            'input_provenance':catalog.get('input_provenance',{}),
            'source_lineage':{
                'renfe':'Published generated Renfe GTFS service-day records (cer/md); never changes schedules.',
                'generalitat':'Reviewed printed cells, some partial templates not date-reverified. A match does not establish independent corroboration or operation.',
                'trenalia':'Secondary view of Renfe data, not independent; selected OD directions only, not full station sequence.'},
            'summary':{'lines':len(results),'gtfs_trips':sum(r['gtfs']['trips'] for r in results),
                'gtfs_calls':sum(r['gtfs']['calls'] for r in results),
                'official_reference_rows':sum(r['generalitat']['reference_rows'] for r in results),
                'official_reference_matched':sum(r['generalitat']['matched_reference_rows'] for r in results),
                'trenalia_queries':sum(len(r['trenalia']['directions']) for r in results),
                'trenalia_status':dict(Counter(q['status'] for r in results for q in r['trenalia']['directions']))},
            'lines':results}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data-dir',type=Path,default=ROOT/'data/v2')
    parser.add_argument('--date',type=date.fromisoformat,required=True)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--trenalia-dir',type=Path,help='Optional deterministic OD responses (YYYY-MM-DD-from-to.json)')
    parser.add_argument('--fetch-trenalia',action='store_true',help='Opt-in bounded public OD sampling')
    args=parser.parse_args()
    report=compare(args.data_dir,args.date,args.trenalia_dir,args.fetch_trenalia)
    args.out.parent.mkdir(parents=True,exist_ok=True)
    args.out.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    print(json.dumps(report['summary'],ensure_ascii=False))

if __name__=='__main__':main()
