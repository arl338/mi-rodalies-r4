#!/usr/bin/env python3
"""Data-integrity gate for the public Rodalies GTFS catalogue and daily files.

Checks what can be verified from the GTFS. A green gate does not certify
service operation, missing intermediate stops or completeness of a source.
"""
from __future__ import annotations
import argparse, json, sys
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
from datetime import datetime

TZ=ZoneInfo('Europe/Madrid')

def validate(out,days=14,min_stations=10,require_pdf_policy=False):
    path=Path(out)
    c=json.loads((path/'catalog.json').read_text(encoding='utf8'))
    assert c['schema']==2 and isinstance(c.get('batch_id'),str) and len(c['batch_id'])>=12
    assert c.get('source') and len(c['lines'])==19
    assert isinstance(c.get('source_quality'),dict) and c['source_quality'].get('source_sha256'), 'El catálogo no está contrastado con el mismo GTFS original que la auditoría; se bloquea la publicación'
    pdf_policy=c.get('pdf_validity')
    if require_pdf_policy:
        assert isinstance(pdf_policy,dict) and pdf_policy.get('schema')==1, 'Required PDF policy evidence missing'
        assert (path/'source_audit.json').is_file(), 'Required source audit missing'
    if pdf_policy is not None:
        from pdf_validity import fingerprint_digest, load_confirmations, decide_pdf, load_sources, HASH
        hashes=pdf_policy['hashes']
        assert pdf_policy['date']==c['coverage_start'] and pdf_policy['fingerprint_digest']==fingerprint_digest(hashes), 'Inconsistent PDF fingerprint evidence'
        if require_pdf_policy:
            day=date.fromisoformat(c['coverage_start'])
            checked=datetime.fromisoformat(pdf_policy['checked_at'])
            generated=datetime.fromisoformat(c['generated_at'])
            assert checked.tzinfo and generated.tzinfo and checked.astimezone(TZ).date()==day and checked<=generated, 'PDF check not scoped to catalog generation'
            assert set(hashes)==set(load_sources(today=day)) and all(h is None or isinstance(h,str) and HASH.fullmatch(h) for h in hashes.values()), 'Invalid or missing PDF source scope'
        proofs=load_confirmations()
    source_audit = path/'source_audit.json'
    if source_audit.exists():
        source_doc = json.loads(source_audit.read_text(encoding='utf8'))
        assert source_doc.get('gtfs_sha256') == c['source_quality']['source_sha256'], 'Auditoría de origen no corresponde al catálogo'
        if require_pdf_policy:
            assert source_doc.get('date_start')==str(date.fromisoformat(c['coverage_start'])-timedelta(days=1)) and source_doc.get('date_end')==c['coverage_end'], 'Source audit date range mismatch'
        for day,audit in source_doc.get('calendar_audit',{}).items():
            assert not audit.get('generator_only_service_ids'), 'Calendario no corroborado: '+day
    assert len(set(x['id'] for x in c['lines']))==19
    assert all(isinstance(x['present'],bool) for x in c['lines'])
    stations={s['id']:s for s in c['stations']}
    assert len(stations)==len(c['stations']) and len(stations)>=min_stations
    assert all(s.get('lines') for s in stations.values())
    assert c['coverage_end']>=c['coverage_start']
    start=date.fromisoformat(c['coverage_start'])-timedelta(days=1)
    files=[start+timedelta(days=i) for i in range(days+1)]
    assert str(files[-1])==c['coverage_end'], 'Periodo de cobertura incoherente'
    published={p.name for p in path.glob('20??-??-??.json')}
    assert published=={str(d)+'.json' for d in files}, 'Faltan/sobran archivos diarios'
    total=0;stats=Counter();mode_stats=defaultdict(Counter);two=Counter();bad=[];seen=defaultdict(set)
    for day in files:
        d=json.loads((path/(str(day)+'.json')).read_text(encoding='utf8'))
        assert d['schema']==2 and d['day']==str(day) and d.get('batch_id')==c['batch_id'], 'Mezcla de lotes GTFS'
        for train in d['trains']:
            assert train['l'] in {line['id'] for line in c['lines']}
            if require_pdf_policy:
                assert not train.get('official_pdf_matches'), 'Undated PDF matching improperly presented as official evidence'
                if train.get('r2_branch_source'):
                    from pdf_validity import reference_state
                    branch=train['r2_branch_source']
                    status=reference_state(train['l'],day,hashes)
                    assert (train['l'] in ('R2N','R2S') and branch.get('valid_on')==str(day)
                            and status['state']=='pdf_fingerprint_verified'
                            and branch.get('source_url')==status['source_url']
                            and branch.get('sha256')==status['observed_sha256']), 'R2 proof not current for service date'
            if pdf_policy is not None and train.get('src','').startswith('official-'):
                original=train.get('pdf_date_proof')
                assert original and decide_pdf(train,day,hashes,proofs) is None and train['pdf_date_proof']==original, 'PDF-only row lacks exact dated source proof'
            stops=train['s'];assert len(stops)>=2
            assert isinstance(train.get('id'),str) and train['id']
            assert train.get('day',str(day)) == str(day), 'Fecha de servicio incoherente'
            assert datetime.fromtimestamp(stops[0][2],TZ).date() in (day,day+timedelta(days=1)), 'Salida fuera del día de servicio GTFS'
            assert all(isinstance(s,list) and len(s)==3 and all(isinstance(x,int) for x in s[1:]) for s in stops)
            assert all(s[0] in stations and train['l'] in stations[s[0]]['lines'] for s in stops)
            assert all(train['l'] in stations[s[0]].get('schedule_lines', []) for s in stops), 'Horario existente sin cobertura de parada: '+train['l']
            assert all(not stations[s[0]].get('reference_only', False) for s in stops), 'Parada con horario mal marcada como referencia'
            assert all(a[1]<=a[2] for a in stops)
            assert all(stops[i][1]>=stops[i-1][2] for i in range(1,len(stops)))
            assert stops[-1][1]>stops[0][2]
            assert stops[-1][1]-stops[0][2]<=24*3600, 'Recorrido ferroviario de más de 24 horas'
            mode=train.get('mode','unknown')
            if c.get('mode_schema') == 1:
                assert mode in ('rail','bus','unknown') and 'mode' in train, 'Unknown transport modality'
                if train.get('src') in ('cer','md'):
                    assert mode == {'2':'rail','3':'bus'}.get(train.get('route_type'),'unknown'), 'GTFS route_type and displayed mode conflict'
                elif train.get('src','').startswith('official-'):
                    assert mode=='rail' and train.get('mode_evidence'), 'PDF mode provenance missing'
                mode_stats[train['l']][mode]+=1
            key=(train['l'],mode,train['n'],stops[0][0],stops[0][2],stops[-1][0],stops[-1][1])
            assert key not in seen[day], 'Servicio duplicado en '+str(day)
            seen[day].add(key)
            total+=1;stats[train['l']]+=1
            if len(stops)==2:two[train['l']]+=1
    for item in c['lines']:
        assert item['present']==(stats[item['id']]>0), 'Línea marcada presente sin horarios: '+item['id']
        assert item['scheduled_trips_in_period']==stats[item['id']], 'Conteo de horarios incoherente: '+item['id']
        if c.get('mode_schema') == 1:
            for field, mode in [('rail_trips_in_period','rail'),('bus_trips_in_period','bus'),
                                ('unknown_mode_trips_in_period','unknown')]:
                assert item.get(field)==mode_stats[item['id']][mode], 'Inconsistent mode totals: '+item['id']
    assert total>0
    print('CALIDAD GTFS: lote',c['batch_id'],'estaciones',len(stations),
          'servicios',total,'líneas cubiertas',sum(bool(stats[x['id']]) for x in c['lines']))
    for l in c['lines']:
        if stats[l['id']]:
            print('CALIDAD LÍNEA',l['id'],'trenes',stats[l['id']],
                  'dos_paradas',two[l['id']],
                  'ATENCIÓN_ORIGEN_INCOMPLETO' if two[l['id']] else '')
    if not c.get('source_quality'):
        print('CALIDAD: SIN AUDITORÍA DE ORIGEN COINCIDENTE; no se declara completitud')
    return {'trains':total,'stations':len(stations),'lines':sum(bool(stats[x['id']]) for x in c['lines'])}

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--out',default='data/v2');ap.add_argument('--days',type=int,default=14)
    ap.add_argument('--require-pdf-policy',action='store_true')
    args=ap.parse_args();validate(args.out,args.days,require_pdf_policy=args.require_pdf_policy)
