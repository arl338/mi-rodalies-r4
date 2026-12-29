#!/usr/bin/env python3
"""Build a Catalonia-only Rodalies timetable from the official Renfe GTFS archives.

The route identifier MUST explicitly name a Rodalies line. Never infer service
eligibility from its geography, a stop shared with Rodalies, or product 'MD'.
No unverified schedules are generated for lines absent from the official feeds.
Python 3.12+ standard library only. The output is static and publicly reusable
under Renfe Data CC BY 4.0 with attribution.
"""
from __future__ import annotations
import argparse, csv, hashlib, io, json, re, sys, unicodedata, urllib.request, urllib.error, zipfile, traceback, time as clock
from collections import defaultdict, Counter
from copy import deepcopy
from datetime import date, datetime, timedelta, time, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
from reference_stations import apply_reference, resolve_reference_codes
from service_calendar import weekend_template
from normalization import MissingTable, station_code, calendar_exceptions, validate_pdf_trip
from pdf_validity import capture as capture_pdf_snapshot, snapshot_hashes, fingerprint_digest, reference_state, decide_pdf, load_confirmations
from official_r4 import load_reference as load_official_r4, supplement_day as supplement_official_r4, reference_metadata as official_r4_metadata
from official_r1 import load_reference as load_official_r1, supplement_day as supplement_official_r1, reference_metadata as official_r1_metadata
from official_rl3 import load_reference as load_official_rl3, supplement_day as supplement_official_rl3, metadata as official_rl3_metadata
from official_supplement import load_reference as load_official_supplement, supplement_day as supplement_official_supplement
from official_regional import load_reference as load_official_regional, supplement_day as supplement_official_regional
from official_r2 import load_reference as load_official_r2, reconcile_day as reconcile_official_r2, metadata as official_r2_metadata

TZ = ZoneInfo('Europe/Madrid')
REFERENCE_FILE = Path(__file__).resolve().parents[1] / 'data' / 'reference' / 'generalitat_lines.json'
STATION_ALIASES_FILE = Path(__file__).resolve().parents[1] / 'data' / 'reference' / 'station_aliases.json'
CERCANIAS = 'https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip'
MEDIA_DISTANCIA = 'https://ssl.renfe.com/gtransit/Fichero_AV_LD/google_transit.zip'
LINES = ['R1','R2','R2N','R2S','R3','R4','R7','R8','RG1','RT1','RT2','RL3','RL4','R11','R13','R14','R15','R16','R17']
LINE_NAMES = {'R2N':'R2 Nord','R2S':'R2 Sud','RG1':'RG1','RT1':'RT1','RT2':'RT2','RL3':'RL3','RL4':'RL4'}
REGIONAL = {'R11','R13','R14','R15','R16','R17'}
# Explicit non-Catalan stations sometimes found on cross-border regional trips.
OUTSIDE = {
    'latour de carol enveitg','latour de carol','la tour de carol',
    'la tor de querol','la tor de querol enveig','enveitg','cerbere','cerbere france',
    'vinaros','vinaros castello','benicarlo','benicarlo peniscola',
    'castello de la plana','castellon de la plana','perpinya','perpignan'
}

def norm(s):
    s = unicodedata.normalize('NFKD', str(s or '').lower())
    return ' '.join(re.sub(r'[^a-z0-9]+',' ', ''.join(c for c in s if not unicodedata.combining(c))).split())

def line_id(s):
    """Accept exact public line IDs, never an unrelated number or 'R' substring."""
    s = norm(s).upper().replace(' ', '')
    if s.startswith('RODALIES'): s=s[8:]
    if s in ('R2NORD','R2NORTE'): return 'R2N'
    if s in ('R2SUD','R2SUR'): return 'R2S'
    return s if s in LINES else None

def infer_line(trip, route):
    """Map public Rodalies line identifiers conservatively.

    Renfe may publish the legacy C-designation inside the GTFS for Catalunya.
    Those labels are accepted ONLY when route_id belongs to Catalunya's GTFS
    nucleus 51. Otherwise C4 could mean Cercanias Madrid, Bilbao, etc.
    """
    tid = str(trip.get('trip_id') or '').strip()
    rid = str(route.get('route_id') or trip.get('route_id') or '').strip()
    short = str(route.get('route_short_name') or '').strip()
    designation = norm(' '.join((short, str(route.get('route_long_name') or ''))))
    if re.search(r'\b(ave|avant|alvia|euromed|intercity|larga distancia|ld)\b', designation):
        return None
    # Renfe's official Catalunya GTFS route_ids explicitly encode the R2
    # commercial branches (e.g. 51T0003R2N and 51T0007R2S). Previously the
    # parser only accepted bare 'R2N'/'R2S' and silently dropped these trips,
    # leaving zero timetables for both lines. The 51T nucleus plus anchored,
    # exact commercial suffix is essential: never infer a branch from station
    # geography or a generic C2 label.
    official_branch = re.fullmatch(r'51T[0-9]{4}(R2N|R2S)', rid, re.I)
    if official_branch:
        explicit_branch=line_id(short)
        branch=official_branch.group(1).upper()
        return branch if explicit_branch in (None,'R2',branch) else None
    # Explicit public Rodalies label has priority. A numeric route id by itself
    # is not a commercial line identifier and must never be interpreted as one.
    explicit = line_id(short)
    if explicit:
        encoded = re.fullmatch(r'51T[0-9]{4}(R2N|R2S|RG1|RT1|RT2|RL3|RL4|R1[134567]|R[123478])', rid, re.I)
        if encoded and encoded.group(1).upper()!=explicit: return None
        return explicit
    # Public GTFS may contain "R4 Manresa - St Vicenc" in a descriptive field.
    # Accept only an isolated initial line token, not R4 embedded in free text.
    for value in (str(route.get('route_long_name') or ''),):
        match = re.match(r'^\s*(R2\s*(?:NORD|SUD)|R(?:G1|T1|T2|L3|L4|1[134567]|[123478]))\b', value, flags=re.I)
        if match and (label := line_id(match.group(1))):
            return label
    # The old Cercanias GTFS sometimes puts the public R4 label in trip_id.
    suffix = re.search(r'(R2N|R2S|RG1|RT1|RT2|RL3|RL4|R1[134567]|R[123478])$', tid, flags=re.I)
    if suffix and re.fullmatch(r'51T[0-9]{4}(?:R2N|R2S|RG1|RT1|RT2|RL3|RL4|R1[134567]|R[123478])', rid, re.I):
        return line_id(suffix.group(1)) if rid.upper().endswith(suffix.group(1).upper()) else None
    for value in (rid, str(trip.get('route_id') or '')):
        if (candidate := line_id(value)):
            return candidate
    # Legacy C-series labels can be ambiguous across Spain. GTFS nucleus 51
    # identifies Rodalies Catalunya, confirmed independently via route_id.
    if re.match(r'^51\d', rid):
        legacy = norm(short).upper().replace(' ', '')
        # C2 branches cannot safely be assigned to R2 Nord/Sud without a
        # verified official line mapping, so leave branch-specific ambiguity.
        legacy_map = {'C1':'R1', 'C2':'R2', 'C3':'R3', 'C4':'R4', 'C7':'R7', 'C8':'R8'}
        return legacy_map.get(legacy)
    return None

def txt(z,name):
    files=[f for f in z.namelist() if f.lower().split('/')[-1]==name]
    if not files: raise MissingTable(f'GTFS missing {name}')
    if len(files)!=1: raise ValueError(f'GTFS ambiguous table {name}')
    return io.TextIOWrapper(z.open(files[0]),encoding='utf-8-sig',errors='strict',newline='')

GTFS_JOIN_KEYS = ('route_id', 'trip_id', 'service_id', 'stop_id', 'parent_station', 'agency_id')
GTFS_REQUIRED = {
    'routes.txt': {'route_id'},
    'trips.txt': {'route_id','trip_id','service_id'},
    'stops.txt': {'stop_id','stop_name'},
    'stop_times.txt': {'trip_id','stop_id','stop_sequence','arrival_time','departure_time'},
    'calendar.txt': {'service_id','start_date','end_date','monday','tuesday','wednesday','thursday','friday','saturday','sunday'},
    'calendar_dates.txt': {'service_id','date','exception_type'},
}

def normalized_csv_rows(stream, table=None):
    """Strip header and relational-ID padding; preserve other raw values.

    Renfe routes.txt pads route IDs while trips.txt does not. Without the
    same canonical join key, route_type (2=rail, 3=bus) is silently lost.
    """
    reader = csv.DictReader(stream)
    if reader.fieldnames is None:
        raise ValueError('GTFS empty CSV without headers')
    names = [name.strip() if name is not None else name for name in reader.fieldnames]
    if len(names) != len(set(names)):
        raise ValueError('GTFS con columnas duplicadas tras normalizar encabezados')
    missing = GTFS_REQUIRED.get(table,set())-set(names)
    if missing: raise ValueError(f'GTFS {table}: missing required columns {sorted(missing)}')
    reader.fieldnames = names
    def normalized():
        for row in reader:
            if None in row or any(v is None for v in row.values()):
                raise ValueError('GTFS malformed CSV row')
            for field in GTFS_JOIN_KEYS:
                if isinstance(row.get(field), str):
                    row[field] = row[field].strip()
            yield row
    return normalized()

def unique_id_index(rows, field):
    """Reject duplicate canonical keys rather than silently merging records."""
    result = {}
    for row in rows:
        key = row.get(field)
        if not key:
            raise ValueError(f'GTFS missing identifier {field}')
        if key in result:
            raise ValueError(f'GTFS duplicate normalized identifier {field}: {key}')
        result[key] = row
    return result

def route_mode(route):
    """Strict GTFS route_type; an absent/unrecognized type is never rail."""
    value = str(route.get('route_type') or '').strip()
    if value == '2': return 'rail'
    if value == '3': return 'bus'
    return 'unknown'

def verified_rail_services(trains):
    """A rail PDF must never be suppressed by a coincident bus/unknown mode."""
    return [t for t in trains if t.get('mode') == 'rail'
            or (not t.get('mode') and t.get('src', '').startswith('official-'))]

def reconcile_pdf_rail_duplicates(existing, additions):
    """Match complete, uniquely corresponding rail itineraries, not just numbers.
    Keep the canonical GTFS identity; preserve the printed number as evidence.
    A bus, unknown mode, partial route or ambiguous match is never collapsed.
    """
    by_stops = defaultdict(list)
    for old in existing:
        if old.get('mode') == 'rail' and old.get('src') in ('cer','md'):
            by_stops[(old['l'], tuple(s[0] for s in old['s']))].append(old)
    matches = {}
    reverse = Counter()
    for i, candidate in enumerate(additions):
        key = (candidate['l'], tuple(s[0] for s in candidate['s']))
        found = [old for old in by_stops[key] if all(
            min(abs(a-b) for a in c[1:3] for b in o[1:3]) <= 60
            for c,o in zip(candidate['s'], old['s']))]
        if len(found)==1:
            matches[i] = found[0]
            reverse[id(found[0])] += 1
        else:
            for old in found:
                reverse[id(old)] += 1
    remaining = []
    for i, candidate in enumerate(additions):
        old = matches.get(i)
        if old is not None and reverse[id(old)] == 1:
            # A template match is historical corroboration, not proof for this date.
            old.setdefault('historical_pdf_matches', []).append({
                'source':candidate['src'], 'printed_number':candidate['n'],
                'proof':'unique_full_stop_sequence_all_times_within_60_seconds'})
        else:
            remaining.append(candidate)
    return remaining

def load(z,name):
    with txt(z,name) as f: return list(normalized_csv_rows(f,name))

def load_optional(z,name):
    try:return load(z,name)
    except MissingTable:return []

def hms(s):
    try:
        parts=[int(x) for x in str(s).split(':')]
        if len(parts)==3 and 0<=parts[0]<48 and 0<=parts[1]<60 and 0<=parts[2]<60:return parts[0]*3600+parts[1]*60+parts[2]
    except (TypeError,ValueError):pass
    return None

def as_ts(d,secs):
    """GTFS defines service times as elapsed seconds after local noon minus 12h.

    Arithmetic in UTC is essential around DST jumps (Europe/Madrid),
    otherwise a train scheduled after the gap can shift by one hour.
    https://gtfs.org/documentation/schedule/reference/#stop_timestxt
    """
    noon_utc = datetime.combine(d,time(12),tzinfo=TZ).astimezone(timezone.utc)
    return int((noon_utc+timedelta(seconds=secs-12*3600)).timestamp())


def parse_gtfs_date(value):
    """Accept GTFS YYYYMMDD or ISO date with explicit validity."""
    raw = str(value or '').strip()
    if not raw:
        return None
    try:
        if re.fullmatch(r'\d{8}', raw):
            return datetime.strptime(raw, '%Y%m%d').date()
        if re.fullmatch(r'\d{4}-\d{2}-\d{2}', raw):
            return date.fromisoformat(raw)
    except ValueError:
        return None
    return None


def service_days(calendar, exceptions, dates):
    """Apply dated weekly calendars followed by explicit additions/removals.

    Missing or malformed bounds never imply unrestricted service validity.
    """
    days = defaultdict(set)
    requested = set(dates)
    week = ('monday','tuesday','wednesday','thursday','friday','saturday','sunday')
    for r in calendar:
        sid = str(r.get('service_id') or '').strip()
        start = parse_gtfs_date(r.get('start_date'))
        end = parse_gtfs_date(r.get('end_date'))
        if not sid or start is None or end is None or end < start:
            continue
        flags=[str(r.get(w) or '').strip() for w in week]
        if any(flag not in ('0','1') for flag in flags):continue
        enabled = [flag == '1' for flag in flags]
        for d in dates:
            if start <= d <= end and enabled[d.weekday()]:
                days[sid].add(d)
    for (sid,d), kinds in calendar_exceptions(exceptions, parse_gtfs_date, requested).items():
        if kinds == {'1'}:
            days[sid].add(d)
        else:
            # Removal and conflicting/invalid exceptions are never assumed active.
            days[sid].discard(d)
    return days


def calendar_diagnostic(calendar, exceptions, trips, dates, source):
    """Report actual GTFS calendar columns, ranges and service coverage."""
    starts, ends = [], []
    missing, invalid, overlaps = 0, 0, 0
    for r in calendar:
        raw_start = str(r.get('start_date') or '').strip()
        raw_end = str(r.get('end_date') or '').strip()
        if not raw_start or not raw_end:
            missing += 1
            continue
        a, b = parse_gtfs_date(raw_start), parse_gtfs_date(raw_end)
        if a is None or b is None or b < a:
            invalid += 1
            continue
        starts.append(a)
        ends.append(b)
        if a <= dates[-1] and b >= dates[0]:
            overlaps += 1
    exception_dates = [d for r in exceptions if (d := parse_gtfs_date(r.get('date'))) is not None]
    declared_ids = {str(r.get('service_id') or '').strip() for r in calendar + exceptions}
    trip_ids = {str(t.get('service_id') or '').strip() for t in trips}
    samples = [{k: r.get(k) for k in ('service_id','start_date','end_date',
                                      'monday','wednesday','sunday')} for r in calendar[:2]]
    print('DIAGNOSTICO CALENDARIO', source,
          'ventana='+str(dates[0])+'..'+str(dates[-1]),
          'campos='+repr(list(calendar[0].keys()) if calendar else []),
          'filas='+str(len(calendar)),
          'sin_fechas='+str(missing),
          'fechas_invalidas='+str(invalid),
          'periodos_solapados='+str(overlaps),
          'rango_inicio='+str(min(starts) if starts else None)+'..'+str(max(starts) if starts else None),
          'rango_fin='+str(min(ends) if ends else None)+'..'+str(max(ends) if ends else None),
          'excepciones='+str(len(exceptions)),
          'rango_excepciones='+str(min(exception_dates) if exception_dates else None)+'..'+str(max(exception_dates) if exception_dates else None),
          'service_ids_en_trips='+str(len(declared_ids & trip_ids)),
          'muestra='+repr(samples),flush=True)
    if not overlaps and not any(d in set(dates) for d in exception_dates):
        print('ALERTA CALENDARIO',source,
              'No se han encontrado calendarios que cubran las fechas solicitadas; '
              'no se presuponen circulaciones.',flush=True)


def stop_key(s):
    """Keep raw station IDs; only exact ADIF IDs or explicit parents resolve."""
    return station_code(s)

def in_catalonia(stop):
    name=norm(stop.get('stop_name'))
    if any(x==name or name.startswith(x+' ') for x in OUTSIDE):return False
    try:
        lat=float(stop.get('stop_lat'));lon=float(stop.get('stop_lon'))
    except (TypeError,ValueError):return True # only allowed when service itself is verified
    return 40.45<=lat<=42.90 and 0.05<=lon<=3.55

# Two cross-border termini explicitly belong to the commercial network.
# Exact GTFS/ADIF identifiers and normalized names, never a broad geography bypass.
VERIFIED_BORDER_STATIONS = {
    "77310": ("R3", "la tor de querol enveig"),
    "79316": ("R11", "cerbere"),
}

def verified_border_station(code, stop, line=None):
    ref = VERIFIED_BORDER_STATIONS.get(str(code))
    return bool(ref and norm(stop.get("stop_name")) == ref[1]
                and (line is None or line == ref[0]))

def valid_line_stop(code, stop, line):
    return in_catalonia(stop) or verified_border_station(code, stop, line)

def number(trip):
    short=str(trip.get('trip_short_name') or '').strip()
    if re.fullmatch(r'\d{3,6}',short):return short
    tid=str(trip.get('trip_id') or '')
    m=re.search(r'(\d{5})(?:R2N|R2S|RG1|RT1|RT2|RL3|RL4|R1[134567]|R[123478])$',tid,re.I)
    return m.group(1) if m else ''

def official_reference():
    """Curated from Generalitat line information; does not claim a full station list."""
    data=json.loads(REFERENCE_FILE.read_text(encoding='utf-8'))
    if data.get('schema')!=1:raise ValueError('Formato de referencia Generalitat no compatible')
    ids=[x['id'] for x in data['lines']]
    if len(ids)!=len(LINES) or set(ids)!=set(LINES) or len(ids)!=len(set(ids)):
        raise ValueError('Referencia oficial: cobertura de líneas incoherente')
    return data

def canonical_station_names():
    """Only exact ADIF identifiers may change display labels. Never merge by name alone."""
    data=json.loads(STATION_ALIASES_FILE.read_text(encoding='utf-8'))
    if data.get('schema')!=1:raise ValueError('Esquema de equivalencias de estaciones desconocido')
    verified={}
    for item in data['stations']:
        code=item['adif_code']
        if not re.fullmatch(r'\d{5}',code) or code in verified:
            raise ValueError('Código ADIF duplicado o inválido: '+code)
        verified[code]=item
    return verified

def validate_official_reference(reference, stations, lines):
    """Cross-check checkpoints using verified ADIF IDs, then explicit names/aliases.

    Fuzzy names produce only suggestions, never automatic matches or new services.
    Records must belong to the SAME requested line. Missing stops are not closures.
    """
    from difflib import SequenceMatcher
    by_line=defaultdict(list)
    for stop in stations:
        for line in stop['lines']:by_line[line].append(stop)
    live={x['id']:x for x in lines}
    checks=[];warnings=[]
    for entry in reference['lines']:
        line=entry['id'];running=live[line]['present'];stops=by_line[line]
        matched=[];unmatched=[];suggestions={}
        for check in entry.get('checkpoints',[]):
            code=check.get('adif_code')
            valid={norm(v) for v in [check['name'],*check.get('aliases',[])]}
            found=next((s for s in stops if str(s['id'])==str(code)),None) if code else None
            method='codigo_adif' if found else None
            # If a code is known, do NOT replace it with a plausible but different
            # station ID: even near-identical names may refer to distinct stations.
            if found is None and not code:
                found=next((s for s in stops if norm(s['name']) in valid or
                            any(norm(a) in valid for a in s.get('aliases',[]))),None)
                method='nombre_exacto' if found else None
            if found:
                matched.append({'reference':check['name'],'station_id':found['id'],
                                'gtfs_name':found.get('gtfs_name') or found['name'],
                                'display_name':found['name'],'match_method':method})
            else:
                unmatched.append(check['name'])
                # Research candidates only; never show as a validated equivalence.
                scored=[]
                for st in stops:
                    names=[st['name'],st.get('gtfs_name',''),*st.get('aliases',[])]
                    sim=max(SequenceMatcher(None,norm(check['name']),norm(n)).ratio() for n in names if n)
                    if sim>=0.78:scored.append((sim,st))
                if scored:
                    suggestions[check['name']]=[{'id':p['id'],'name':p['name'],
                         'similarity':round(score,2),'verified':False}
                         for score,p in sorted(scored,key=lambda z:z[0],reverse=True)[:3]]
        if not running:status='sin_horarios_publicados'
        elif unmatched:status='pendiente_contraste'
        else:status='controles_localizados'
        checks.append({'id':line,'area':entry['area'],'corridor':entry['corridor'],
                       'url':entry['url'],'timetable_pdf':entry.get('timetable_pdf'),
                        'timetable_pdf_weekend':entry.get('timetable_pdf_weekend'),
                        'timetable_effective_from':entry.get('timetable_effective_from'),
                        'timetable_effective_through':entry.get('timetable_effective_through'),
                        'timetable_note':entry.get('timetable_note'),
                        'service_alteration_url':entry.get('service_alteration_url'),
                        'status':status,
                       'scheduled_trips':live[line]['scheduled_trips_in_period'],
                       'gtfs_station_count':len(stops),
                       'reference_checkpoints':len(entry.get('checkpoints',[])),
                       'matched':matched,'not_found_in_gtfs':unmatched,
                       'unverified_name_suggestions':suggestions})
        if running and unmatched:
            warnings.append(f'{line}: {len(unmatched)} puntos sin concordancia de código/nombre ('+
                            ', '.join(unmatched)+') — revisar cambio de nombre o cobertura del servicio')
    return {'source':reference['source_index'],
            'method':'ADIF ID verificado > nombres y alias exactos > sugerencias de revisión; NO exhaustivo',
            'lines':checks,'warnings':warnings}

def download(url,max_mb=75):
    """Fetch fresh GTFS with bounded retries for transient network failures.

    Never fall back to an old archive or to unvalidated bytes. HTTP 4xx errors
    other than 408/429 are not transient and must fail the publication.
    """
    request=urllib.request.Request(url,headers={'User-Agent':'MiRodalies/2.0 (+GTFS public data CC BY 4.0)'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request,timeout=55) as response:
                raw=response.read(max_mb*1024*1024+1)
            if len(raw)>max_mb*1024*1024:raise ValueError('GTFS too large')
            if not raw.startswith(b'PK'):raise ValueError('GTFS source did not return ZIP')
            return raw
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            code=getattr(exc, 'code', None)
            retryable=(code is None or code in (408,429,500,502,503,504))
            if not retryable or attempt==2:
                raise
            delay=3*(attempt+1)
            print(f'GTFS download attempt {attempt+1}/3 failed ({type(exc).__name__}, HTTP {code}); '
                  f'retrying in {delay} seconds',flush=True)
            clock.sleep(delay)
    raise RuntimeError('GTFS download attempts exhausted')

def parse_archive(raw,source,dates,diagnostics=None):
    records=[]
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        routes=unique_id_index(load(z,'routes.txt'),'route_id')
        trips=load(z,'trips.txt')
        unique_id_index(trips,'trip_id')
        calendar=load_optional(z,'calendar.txt')
        exceptions=load_optional(z,'calendar_dates.txt')
        calendar_diagnostic(calendar,exceptions,trips,dates,source)
        services=service_days(calendar,exceptions,dates)
        if diagnostics is not None:
            for row in calendar:
                start,end=parse_gtfs_date(row.get('start_date')),parse_gtfs_date(row.get('end_date'))
                if start is None or end is None or end<start or any(str(row.get(w) or '').strip() not in ('0','1') for w in ('monday','tuesday','wednesday','thursday','friday','saturday','sunday')):
                    diagnostics.append({'source':source,'service_id':row.get('service_id'),'reason':'invalid_calendar_row'})
            for (sid,day), kinds in calendar_exceptions(exceptions,parse_gtfs_date,set(dates)).items():
                if kinds not in ({'1'},{'2'}):
                    diagnostics.append({'source':source,'date':str(day),'service_id':sid,'reason':'conflicting_or_invalid_calendar_exception','values':sorted(kinds)})
        selected={}; all_recognized={}
        route_preview=[]
        for rid,r in list(routes.items())[:7]:
            route_preview.append(f"{rid!r}:{r.get('route_short_name','')!r}")
        print(f"DIAGNOSTICO {source}: {len(routes)} rutas, {len(trips)} viajes, "
              f"{len(calendar)} filas calendar, {len(exceptions)} excepciones, "
              f"{sum(bool(v) for v in services.values())} service_id activos. "
              f"Ejemplos de rutas: {route_preview}", flush=True)
        for t in trips:
            label=infer_line(t,routes.get(t.get('route_id'),{}))
            if label:
                all_recognized[t['trip_id']]=label
                if services.get(t.get('service_id')):
                    selected[t['trip_id']]=(t,label,services[t['service_id']])
        # Source diagnostics for the official R2 Nord and R2 Sud route IDs.
        # A route can be present but have no active service_id in the date
        # window; never confuse missing service with parser rejection.
        branch_routes={rid:info for rid,info in routes.items()
                       if re.fullmatch(r'51T[0-9]{4}R2[NS]',str(rid or ''),re.I)}
        branch_all=Counter()
        branch_active=Counter()
        branch_discarded=Counter()
        for item in trips:
            rid=item.get('route_id')
            if rid in branch_routes:
                branch_all[rid]+=1
                if services.get(item.get('service_id')): branch_active[rid]+=1
                elif item.get('service_id'): branch_discarded[rid]+=1
        print('AUDITORIA RAMALES R2',source,
              'route_ids',dict(sorted((rid,info.get('route_short_name'))
                                     for rid,info in branch_routes.items())),
              'trips',dict(branch_all),'active',dict(branch_active),
              'inactive_or_unusable_calendar',dict(branch_discarded),flush=True)
        print(f"DIAGNOSTICO {source}: {len(all_recognized)} viajes con línea identificada, "
              f"{len(selected)} viajes activos en las fechas solicitadas, "
              f"ejemplos de trip_id: {[t['trip_id'] for t in trips[:3]]}", flush=True)
        stops_raw=load(z,'stops.txt')
        stop_index=unique_id_index(stops_raw,'stop_id')
        # Resolve platform -> parent station when the parent is present; avoid
        # having different platforms masquerading as different interchange stations.
        def canonical(sid):
            s=stop_index.get(sid,{})
            parent=s.get('parent_station')
            code, stop = (stop_key(parent),stop_index[parent]) if parent in stop_index else (stop_key(sid),s)
            return (code if re.fullmatch(r'\d{5}',code) else source+':'+code),stop
        by_trip=defaultdict(list);catalog_candidates={}
        with txt(z,'stop_times.txt') as f:
            for r in normalized_csv_rows(f,'stop_times.txt'):
                tid=r.get('trip_id')
                if tid not in all_recognized:continue
                sid=r.get('stop_id')
                if sid not in stop_index:continue
                code,stop=canonical(sid)
                if not valid_line_stop(code,stop,all_recognized[tid]):continue
                if code not in catalog_candidates:
                    catalog_candidates[code]={'name':stop.get('stop_name','').strip(),'lat':stop.get('stop_lat',''),'lon':stop.get('stop_lon',''),'lines':set()}
                catalog_candidates[code]['lines'].add(all_recognized[tid])
                if tid not in selected:continue
                a=hms(r.get('arrival_time'));d=hms(r.get('departure_time'))
                if a is None and d is None:continue
                a=a if a is not None else d;d=d if d is not None else a
                try:seq=int(r.get('stop_sequence') or '')
                except (ValueError,TypeError):continue
                if seq<0 or a>d:continue
                by_trip[tid].append((seq,code,stop,a,d))
        print(f"DIAGNOSTICO {source}: {len(by_trip)} viajes activos con paradas procesables, "
              f"{len(catalog_candidates)} paradas candidatas", flush=True)
        for tid,stops in by_trip.items():
            if len(stops)<2:continue
            trip,label,days=selected[tid]
            route = routes.get(trip.get('route_id'), {})
            mode = route_mode(route)
            stops.sort(key=lambda x:x[0])
            # Skip invalid order, duplicate station calls or truncated itineraries.
            if any(stops[i][0]<=stops[i-1][0] or stops[i][3]<stops[i-1][4] for i in range(1,len(stops))):continue
            clean=[]
            for _,code,stop,a,d in stops:
                if clean and clean[-1][0]==code and clean[-1][2]==a:continue
                clean.append((code,stop,a,d))
            if len(clean)<2:continue
            head=(trip.get('trip_headsign') or '').strip()
            for day in days:
                ss=[[code,as_ts(day,a),as_ts(day,d)] for code,_,a,d in clean]
                if ss[-1][1]<=ss[0][2]:continue
                records.append({'id':tid,'n':number(trip),'l':label,'dest':head or clean[-1][1].get('stop_name') or '',
                                'src':source,'day':day.isoformat(),'s':ss,
                                'mode':mode,'route_id':trip.get('route_id',''),
                                'route_type':str(route.get('route_type') or '').strip(),
                                'stations':{code:{'name':stop.get('stop_name','').strip(),
                                    'lat':stop.get('stop_lat',''),'lon':stop.get('stop_lon','')} for code,stop,_,_ in clean}})
    print(f"DIAGNOSTICO {source}: {len(records)} instancias de tren generadas", flush=True)
    return records,catalog_candidates

def dedupe(records, diagnostics=None):
    """Collapse only identical/contained source calls. Quarantine conflicting
    records sharing an endpoint identity rather than invent a merged sequence."""
    groups=defaultdict(list)
    for r in records:
        stops=r['s']
        key=(r['day'],r['l'],r.get('mode','unknown'),r['n'],stops[0][0],stops[0][2],stops[-1][0],stops[-1][1])
        groups[key].append(r)
    result=[]
    def contained(short,long):
        iterator=iter(long)
        return all(any(call==candidate for candidate in iterator) for call in short)
    for key, group in groups.items():
        best=max(group,key=lambda r:(len(r['s']),r['id']))
        if all(contained(r['s'],best['s']) for r in group):
            result.append(best)
        elif diagnostics is not None:
            diagnostics.append({'source':'gtfs','line':key[1],'date':key[0],
                'reason':'conflicting_duplicate_itineraries','ids':[r['id'] for r in group]})
    return result

def reconcile_rl4_fragments(records, reference):
    """Preserve both raw fragments of an exactly corroborated RL4 service.
    Do not merge on train number alone: require unique same-day typed rail
    pieces, exact shared call, full printed station sequence and every clock.
    No times are created or interpolated. Unmatched records remain intact.
    """
    refs = defaultdict(list)
    for row in reference.get("services", []):
        if row.get("line") == "RL4":
            refs[row.get("train_number")].append(row)
    by_day_number = defaultdict(list)
    for r in records:
        if r.get("l") == "RL4" and r.get("mode") == "rail":
            by_day_number[(r["day"],r["n"])].append(r)
    proposals = defaultdict(list)
    for frag in records:
        if not (frag.get("l") == "R4" and frag.get("mode") == "rail"
                and len(frag.get("s", [])) == 2
                and [x[0] for x in frag["s"]] == ["78600", "78506"]):
            continue
        targets = by_day_number[(frag["day"],frag["n"])]
        if len(targets) != 1:
            continue
        target = targets[0]
        if frag["src"] != target["src"] or frag["s"][-1] != target["s"][0]:
            continue
        merged = frag["s"][:-1] + target["s"]
        if len({x[0] for x in merged}) != len(merged):
            continue
        day = date.fromisoformat(frag["day"])
        template = weekend_template(day)
        proof = []
        for row in refs[frag["n"]]:
            if row["calendar"] not in (template, "daily"):
                continue
            if [x[0] for x in merged] != [p[0] for p in row["stops"]]:
                continue
            # Departure minutes must equal printed cells; require same
            # civil service day. Source timestamps remain byte-for-byte.
            if all(datetime.fromtimestamp(call[2],TZ).date()==day and
                   datetime.fromtimestamp(call[2],TZ).hour*60+datetime.fromtimestamp(call[2],TZ).minute==p[1]
                   for call,p in zip(merged,row["stops"])):
                proof.append(row)
        if len(proof)==1:
            proposals[id(target)].append((frag,target,merged))
    consumed=set(); joins=0
    for candidates in proposals.values():
        if len(candidates)!=1:
            continue
        frag,target,merged=candidates[0]
        # Audit provenance only, never promote the R4 ID to RL4 live evidence.
        target["s"]=merged
        target["stations"]={**frag["stations"],**target["stations"]}
        target["rl4_fragment_proof"]={"source_fragment_id":frag["id"], "source_fragment_line":"R4",
            "source":"https://rodalies.gencat.cat/web/.content/02_Horaris/horaris/RL3RL4.pdf",
            "proof":"unique_same_number_service_day_exact_shared_call_all_printed_cells"}
        consumed.add(id(frag));joins+=1
    return [r for r in records if id(r) not in consumed], joins

def build(cer,md,output,days,base=None,pdf_snapshot=None):
    base=base or datetime.now(TZ).date()
    # Include the previous service day for GTFS trips with 24:xx–29:xx times.
    dates=[base-timedelta(days=1)]+[base+timedelta(days=i) for i in range(days)]
    results=[]; errors=[]; static_catalog={}; all_stop_candidates={}
    normalization_issues=[]
    pdf_hashes=snapshot_hashes(pdf_snapshot,base)
    def reviewed(label, loader):
        try: return loader()
        except (OSError,ValueError,KeyError,TypeError,IndexError) as exc:
            normalization_issues.append({'source':label,'reason':'reference_rejected','detail':str(exc)})
            errors.append(f'Referencia {label} aislada: {exc}')
            return None
    # Bind batch identity to every local reference and generator implementation.
    provenance = {}
    for folder in (REFERENCE_FILE.parent, Path(__file__).resolve().parent):
        for item in sorted(folder.glob('*.json' if folder == REFERENCE_FILE.parent else '*.py')):
            provenance[folder.name + '/' + item.name] = hashlib.sha256(item.read_bytes()).hexdigest()
    provenance_digest = hashlib.sha256(json.dumps(provenance, sort_keys=True).encode()).digest()
    batch_id=hashlib.sha256(cer+(md or b'')+str(base).encode()+provenance_digest+fingerprint_digest(pdf_hashes).encode()).hexdigest()[:20]
    for source,raw in [('cer',cer),('md',md)]:
        if raw is None:errors.append(f'{source}: fuente no disponible');continue
        try:
            # All stops in the published GTFS are potential *station IDs*, not
            # evidence of active timetables on any particular line.
            source_candidates={}
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                all_rows=load(z,'stops.txt')
                raw_stops=unique_id_index(all_rows,'stop_id')
                for raw_stop in all_rows:
                    parent=raw_stops.get(str(raw_stop.get('parent_station')))
                    st=parent or raw_stop
                    code=stop_key(st.get('stop_id'))
                    if not re.fullmatch(r'\d{5}',code) or not (in_catalonia(st) or verified_border_station(code,st)):
                        continue
                    if code not in source_candidates:
                        try:
                            lat=float(st.get('stop_lat')) if st.get('stop_lat') else None
                            lon=float(st.get('stop_lon')) if st.get('stop_lon') else None
                        except (ValueError,TypeError):
                            lat=lon=None
                        source_candidates[code]={'name':st.get('stop_name','').strip(),
                                                    'lat':lat,'lon':lon}
            found,candidates=parse_archive(raw,source,dates,normalization_issues)
            for code,stop in source_candidates.items(): all_stop_candidates.setdefault(code,stop)
            results.extend(found)
            for code,stop in candidates.items():
                if code not in static_catalog:static_catalog[code]=stop
                else:static_catalog[code]['lines'].update(stop['lines'])
        except Exception as ex:
            normalization_issues.append({'source':source,'reason':'gtfs_source_rejected','detail':str(ex)})
            errors.append(f'{source}: {type(ex).__name__}: {ex}')
            print(f"ERROR DE PARSEO {source}: {type(ex).__name__}: {ex}",file=sys.stderr,flush=True)
            traceback.print_exc(file=sys.stderr)
    if not results:
        raise ValueError('No se han generado recorridos Rodalies. ' +
                         ' ; '.join(errors) +
                         '. Revisar las líneas DIAGNOSTICO del job: rutas, '
                         'viajes reconocidos, calendario, paradas y errores de parseo. ' +
                         'No se publican datos ficticios.')
    rows=dedupe(results,normalization_issues)
    # Renfe currently splits the first two RL4 calls into an R4-labelled
    # fragment. Do not discard either call: join a uniquely concordant pair
    # only when the reviewed official full row proves every call.
    supplementary_reference = reviewed('Additional', load_official_supplement)
    rows, rl4_joined = reconcile_rl4_fragments(rows, supplementary_reference or {})
    if rl4_joined:
        print("RL4: fragmentos R4 unidos con recorrido RL4 completo y prueba PDF:", rl4_joined, flush=True)
    stations={};by_day=defaultdict(list);by_line=Counter()
    for code,stop in static_catalog.items():
        stations[code]={'id':code,'name':stop['name'] or code,'lat':float(stop['lat']) if stop['lat'] else None,'lon':float(stop['lon']) if stop['lon'] else None,'lines':set(stop['lines'])}
    # Canonical public names and historical aliases: exact ADIF code only.
    canonical_names=canonical_station_names()
    for code,st in stations.items():
        if code in canonical_names:
            official=canonical_names[code]
            st['gtfs_name']=st['name'];st['name']=official['display_name']
            st['aliases']=sorted(set([*official.get('aliases',[]),st['gtfs_name']]))
            st['name_source']='ADIF/BOE';st['name_sources']=official.get('sources',[])
    schedule_station_lines=defaultdict(set)
    for row in rows:
        by_line[row['l']]+=1
        for code,stop in row.pop('stations').items():
            schedule_station_lines[code].add(row['l'])
            if code not in stations or (not stations[code]['name'] and stop['name']):
                lat=stop['lat'];lon=stop['lon']
                stations[code]={'id':code,'name':stop['name'] or code,'lat':float(lat) if lat else None,'lon':float(lon) if lon else None,'lines':set()}
            stations[code]['lines'].add(row['l'])
        by_day[row.pop('day')].append(row)
    for code,st in stations.items():
        if code in canonical_names and st.get('name_source')!='ADIF/BOE':
            official=canonical_names[code];st['gtfs_name']=st['name'];st['name']=official['display_name']
            st['aliases']=sorted(set([*official.get('aliases',[]),st['gtfs_name']]))
            st['name_source']='ADIF/BOE';st['name_sources']=official.get('sources',[])
    reference_inventory=apply_reference(stations,all_stop_candidates,
                                         schedule_station_lines,canonical_names,LINES)
    # RL3 is not included in the published Renfe suburban GTFS even though
    # the current official Rodalies timetable lists twelve weekday and four
    # weekend trains with all nine exact stops. Never infer RL4 from it.
    pdf_rl3_meta=None
    pdf_rl3_counts={}
    if len(all_stop_candidates)>=100 and {'78400','78407','78500'}<=set(stations):
        rl3_ref=reviewed('RL3',load_official_rl3)
        if rl3_ref is None: rl3_ref={'services':[]}
        for d in dates:
            key=d.isoformat()
            extra=(reviewed('RL3:'+key,lambda: supplement_official_rl3(d,verified_rail_services(by_day[key]),rl3_ref,normalization_issues)) or []) if rl3_ref.get('source') else []
            pdf_rl3_counts[key]=len(extra)
            by_day[key].extend(extra)
        pdf_rl3_meta=official_rl3_metadata(rl3_ref,pdf_rl3_counts) if rl3_ref.get('source') else None
        print('RL3 official PDF adds',sum(pdf_rl3_counts.values()),
              'documented planned trips with 9 verified stations.',flush=True)
    # For R1, the official PDF provides 27 exact station columns for each
    # train in both directions. All 123 R1 GTFS trips were independently
    # verified against two or more official PDF station times.
    pdf_r1_meta=None
    pdf_r1_counts={}
    if by_line['R1']>0 and {'72305','79500','79200'}<=set(stations) and len(all_stop_candidates)>=100:
        reference_r1=reviewed('R1',load_official_r1)
        for d in dates:
            day=d.isoformat()
            extras=reviewed('R1:'+day,lambda: supplement_official_r1(d,verified_rail_services(by_day[day]),reference_r1,normalization_issues)) or [] if reference_r1 else []
            pdf_r1_counts[day]=len(extras)
            by_day[day].extend(extras)
        pdf_r1_meta=official_r1_metadata(reference_r1,pdf_r1_counts) if reference_r1 else None
        print('R1 official PDF adds',sum(pdf_r1_counts.values()),
              'planned trains without removing GTFS.',flush=True)
    # Complement incomplete Renfe stop_times with directly observed cells
    # from the official Rodalies R4 PDF (verified against full-route GTFS).
    # Keep original GTFS records and their identities unchanged.
    pdf_r4_meta=None
    # Synthetic/minimal fixture feeds must not be enriched with production
    # timetables. Full Renfe archives contain the wider Catalan station set.
    if by_line['R4']>0 and {'78710','78805'}<=set(stations) and len(all_stop_candidates)>=100:
        pdf_ref=reviewed('R4',load_official_r4)
        pdf_counts={}
        for d in dates:
            key=d.isoformat()
            additions=(reviewed('R4:'+key,lambda: supplement_official_r4(d,verified_rail_services(by_day[key]),pdf_ref,normalization_issues)) or []) if pdf_ref else []
            pdf_counts[key]=len(additions)
            by_day[key].extend(additions)
        pdf_r4_meta=official_r4_metadata(pdf_ref,pdf_counts) if pdf_ref else None
        print('R4 official PDF added',sum(pdf_counts.values()),
              'schedule-only services (GTFS always retained).',flush=True)
    
    # Supplement explicitly printed RT1, RT2, RL4, RG1 and R17 rows. The official PDF
    # contains two inconsistent RL4 source rows; these are excluded rather than
    # fabricated. Do not infer any omitted or greyed-out intermediate stops.
    regional_reference = reviewed('Regional',lambda: resolve_reference_codes(load_official_regional(),
                                                 reference_inventory['reference_code_aliases'],normalization_issues))
    supplementary_counts = Counter()
    regional_counts = Counter()
    # Fixture GTFS feeds deliberately contain only a handful of stations.
    # Do not inject full-network official PDF trains into such synthetic tests.
    # For real feeds, require all stops used by an imported PDF row to exist
    # in the reviewed station inventory with the correct commercial line.
    production_feed = len(all_stop_candidates) >= 100
    if production_feed:
        for ref, supplement, counts in (
            (supplementary_reference, supplement_official_supplement, supplementary_counts),
            (regional_reference, supplement_official_regional, regional_counts),
        ):
            if ref is None: continue
            for d in dates:
                key = d.isoformat()
                extras = reviewed(supplement.__module__+':'+key,lambda: supplement(d, verified_rail_services(by_day[key]), ref, normalization_issues)) or []
                extras = reconcile_pdf_rail_duplicates(by_day[key], extras)
                accepted=[]
                for train in extras:
                    if not validate_pdf_trip(train,stations):
                        normalization_issues.append({'source':train['src'],'line':train['l'],'id':train['id'],'reason':'invalid_station_membership_or_chronology'})
                        continue
                    counts[train['l']] += 1
                    accepted.append(train)
                by_day[key].extend(accepted)
    print('Additional official PDF schedules:', dict(supplementary_counts), flush=True)
    print('Verified regional PDF schedules:', dict(regional_counts), flush=True)

    # R2 Nord and R2 Sud must be separate commercial lines. The official CER
    # ZIP currently omits the branch route IDs; import only verified printed
    # PDF cells, with source validity and no guessed intermediate stops.
    r2_reference = reviewed('R2',load_official_r2)
    r2_expiry = date.fromisoformat(r2_reference["valid_through"]) if r2_reference else date.min
    if production_feed and base > r2_expiry:
        errors.append(
            "El cuadro oficial R2 Nord/Sud ha caducado el "+str(r2_expiry)+
            ". Se excluyen los horarios PDF caducados; revisar nueva fuente oficial.")
    elif production_feed and dates[-1] > r2_expiry:
        errors.append(
            "Horario oficial R2 Nord/Sud válido solo hasta "+str(r2_expiry)+
            "; días posteriores sin servicios PDF verificados, revisar nuevo cuadro.")
    elif production_feed and (r2_expiry-base).days <= 7:
        errors.append(
            "El cuadro oficial R2 Nord/Sud vence el "+str(r2_expiry)+
            ": revisar su sustitución en la web de Rodalies.")
    r2_counts = Counter()
    r2_count_by_day = {}
    if production_feed and r2_reference:
        for d in dates:
            key = d.isoformat()
            status=reference_state('R2N',d,pdf_hashes)
            if status["state"] != "pdf_fingerprint_verified":
                if status["state"] != "outside_validity":
                    normalization_issues.append({**status,'source':'official-r2-pdf','line':'R2N','day':key,'reason':status["state"]})
                    normalization_issues.append({**status,'source':'official-r2-pdf','line':'R2S','day':key,'reason':status["state"]})
                continue
            # Reassign only a unique, complete, positively matched official
            # branch row. GTFS journey identity, clocks and stops remain intact.
            candidate_day=deepcopy(by_day[key])
            report = reviewed('R2:'+key,lambda: reconcile_official_r2(d, candidate_day, r2_reference))
            if report is None: continue
            for t in candidate_day:
                if t.get('r2_branch_source'):
                    t['r2_branch_source'].update({'source_url':status['source_url'],
                                                 'sha256':status['observed_sha256']})
            by_day[key]=candidate_day
            r2_count_by_day[key] = report
            r2_counts.update({line: report.get(line, 0) for line in ('R2N','R2S')})
        # The source has a verified special R2 Nord service from Barcelona
        # Estació de França to Aeroport, beyond the usual 21-station corridor.
        # Include that stop in the selector only when the official PDF
        # documents an actual train call, not from geographic inference.
        if any(train["l"]=="R2N" and
               any(call[0]=="79400" for call in train["s"])
               for trains in by_day.values() for train in trains):
            st=stations["79400"]
            refs=set(st.get("reference_lines",[]))
            refs.add("R2N")
            st["reference_lines"]=sorted(refs,key=LINES.index)
            reference_inventory['line_station_counts']['R2N']=sum('R2N' in s.get('reference_lines',[]) for s in stations.values())
            st.setdefault("official_service_variants",[]).append(
                "R2N: Estació de França → Aeroport (documented PDF special service)")
    pdf_r2_meta=official_r2_metadata(r2_reference,r2_count_by_day) if r2_reference else {'status':'reference_rejected'}
    pdf_r2_meta['reconciled_counts'] = dict(r2_counts)
    print('R2 Nord/Sud: unique GTFS journeys classified by reviewed PDF:',dict(r2_counts),flush=True)

    # Final source boundary for every PDF adapter. A rejected row does not
    # prevent publication of unrelated, validated schedules.
    confirmations=reviewed('PDF date confirmations',load_confirmations) or {}
    withheld=Counter()
    for day, daily in by_day.items():
        valid=[]
        for train in daily:
            if train.get('src','').startswith('official-'):
                if not validate_pdf_trip(train,stations):
                    normalization_issues.append({'source':train['src'],'line':train['l'],'id':train['id'],'reason':'invalid_station_membership_or_chronology'})
                    continue
                issue=decide_pdf(train,date.fromisoformat(day),pdf_hashes,confirmations)
                if issue:
                    normalization_issues.append(issue)
                    withheld[train['l']]+=1
                    continue
            valid.append(train)
        by_day[day]=valid
    # Recount after date-specific gating for every adapter.
    regional_counts=Counter(t['l'] for daily in by_day.values() for t in daily if t.get('src')=='official-regional-pdf')
    supplementary_counts=Counter(t['l'] for daily in by_day.values() for t in daily if t.get('src')=='official-supplement-pdf')
    if withheld:
        errors.append("Horarios PDF sin corroboración para la fecha: "+str(sum(withheld.values()))+" candidatos aislados por línea "+str(dict(withheld))+". No equivalen a cancelaciones; GTFS conservado.")
    # Keep actual published supplement counts consistent after quarantine.
    for meta, source in ((pdf_r1_meta,'official-r1-pdf'),(pdf_r4_meta,'official-r4-pdf'),(pdf_rl3_meta,'official-rl3-pdf')):
        if meta is not None:
            field='supplement_count_by_day' if source=='official-r4-pdf' else 'count_by_day'
            meta[field]={day:sum(t.get('src')==source for t in daily) for day,daily in by_day.items()}
    # Published stop-level schedules include verified official PDFs as well as
    # Renfe GTFS. Refresh the station-level coverage AFTER the PDF supplements;
    # otherwise RL3 (and PDF-only calls) appear as 'sin horario' in the UI.
    # This does not establish service for any other line sharing the station.
    mode_counts = defaultdict(Counter)
    gtfs_station_lines = defaultdict(set)
    by_line = Counter()
    for station in stations.values():
        station['schedule_lines'] = []
        station['reference_only'] = True
    for daily_trains in by_day.values():
        for train in daily_trains:
            if train.get('src', '').startswith('official-'):
                train.setdefault('mode', 'rail')
                train.setdefault('mode_evidence', 'verified_official_rail_timetable')
            mode = train.get('mode', 'unknown')
            if mode not in ('rail', 'bus', 'unknown'):
                raise ValueError('Invalid transport mode: '+str(mode))
            train['mode'] = mode
            line = train['l']
            mode_counts[line][mode] += 1
            if train.get('src') in ('cer','md'):
                by_line[line] += 1
            for code, _arrival, _departure in train['s']:
                if code not in stations:
                    raise ValueError(f'Horario oficial {line} refiere a una parada no catalogada: {code}')
                station = stations[code]
                if train.get('src') in ('cer','md'):
                    gtfs_station_lines[code].add(line)
                station['lines'].add(line)
                existing = set(station.get('schedule_lines', []))
                if line not in existing:
                    existing.add(line)
                    station['schedule_lines'] = sorted(existing, key=LINES.index)
                station['reference_only'] = False

    out=Path(output);out.mkdir(parents=True,exist_ok=True)
    for existing in out.glob('20??-??-??.json'):existing.unlink()
    for d in dates:
        daily=sorted(by_day[d.isoformat()],key=lambda r:r['s'][0][2])
        (out/f'{d.isoformat()}.json').write_text(json.dumps({'schema':2,'day':d.isoformat(),'batch_id':batch_id,'trains':daily},ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    source_quality=None
    audit_path=out/'source_audit.json'
    if audit_path.exists():
        try:
            raw_audit=json.loads(audit_path.read_text(encoding='utf8'))
            if cer is not None and raw_audit.get('gtfs_sha256')==hashlib.sha256(cer).hexdigest() and raw_audit.get('date_start')==str(dates[0]) and raw_audit.get('date_end')==str(dates[-1]):
                source_quality={'source_sha256':raw_audit['gtfs_sha256'],
                                'by_line':{k:{field:val for field,val in info.items() if field!='samples'}
                                           for k,info in raw_audit['by_line'].items()},
                                'discarded_stop_times':raw_audit.get('discarded_stop_times',{}),
                                'calendar_audit':raw_audit.get('calendar_audit',{})}
            else:
                errors.append('La auditoría de la fuente corresponde a otro ZIP GTFS: no se usa como evidencia.')
        except (ValueError,TypeError,KeyError) as exc:
            errors.append('Informe de auditoría de origen no válido: '+str(exc))
    reference=official_reference()
    # Compare Generalitat checkpoints against GTFS services, never against
    # the expanded static inventory (which may have no train times).
    audit=validate_official_reference(reference,[dict(st,lines=list(gtfs_station_lines[st['id']])) for st in stations.values()],
                                     [{'id':line,'present':by_line[line]>0,'scheduled_trips_in_period':by_line[line]} for line in LINES])
    # Document age is not validity: flag references requiring renewed review.
    document_review = []
    for label, filename, field in (
        ("R4", "r4_official_timetable.json", "verified_at"),
        ("R1", "r1_official_timetable.json", "verified_date"),
        ("RL3", "rl3_official_timetable.json", "verified_date"),
        ("Additional", "additional_official_timetables.json", "validated_on"),
        ("Regional", "official_regional_verified.json", "source_verified_on"),
    ):
        verified = reviewed(label+' review date',lambda: date.fromisoformat(json.loads((REFERENCE_FILE.parent / filename).read_text(encoding='utf8'))[field]))
        if verified is None: continue
        age = (base - verified).days
        document_review.append({"source": label, "verified_on": str(verified),
                                "age_days": age, "review_due": age >= 30,
                                "validity_confirmed": False})
        if production_feed and age >= 30:
            errors.append(f"Referencia PDF {label}: {age} días desde revisión; vigencia pendiente de contraste.")
    catalog={
       'document_review':document_review,
       'pdf_validity':{'schema':1,'date':base.isoformat(),'hashes':pdf_hashes,'fingerprint_digest':fingerprint_digest(pdf_hashes),
           'checked_at':(pdf_snapshot or {}).get('checked_at') if pdf_hashes else None,
           'expiry':(pdf_snapshot or {}).get('expiry',[]),'withheld_by_line':dict(withheld),'policy':'PDF-only rows require current hash and exact full-call dated planner evidence; original GTFS retained.'},
       'normalization':{'schema':1,'status':'review_required' if normalization_issues else 'validated','counts':dict(Counter(i['reason'] for i in normalization_issues)),'issues':normalization_issues},
       'input_provenance':provenance,'schema':2,'mode_schema':1,'batch_id':batch_id,'generated_at':datetime.now(TZ).isoformat(),
       'coverage_start':base.isoformat(),'coverage_end':dates[-1].isoformat(),
       'source':'Renfe Data GTFS + PDF oficials R1/R2N/R2S/R4/RL3/RT1/RT2/RL4/RG1/R17/R11/R13/R14/R15/R16; horaris programats, no circulació confirmada',
       'station_names':'ADIF/BOE exact code > GTFS stop ID > isolated reference placeholder; no inferred timetable',
       'source_urls':{'cer':CERCANIAS,'md':MEDIA_DISTANCIA},'license':'CC BY 4.0',
       'official_reference':audit,'source_quality':source_quality,
       'network_reference':reference_inventory,
       'official_r4_pdf':pdf_r4_meta,
       'official_r1_pdf':pdf_r1_meta,
       'official_rl3_pdf':pdf_rl3_meta,
       'official_r2_pdf':pdf_r2_meta,
       'regional_official_pdf':{'sources':(regional_reference or {}).get('sources',[]), 'counts':dict(regional_counts),
             'notes':(regional_reference or {}).get('notes',[]), 'seasonal_sources':(regional_reference or {}).get('seasonal_sources',[])},
       'additional_official_pdf':{'sources':(supplementary_reference or {}).get('sources',[]),
            'counts':dict(supplementary_counts), 'excluded':(supplementary_reference or {}).get('excluded',[]),
            'note':(supplementary_reference or {}).get('note','Reference rejected')},
       'lines':[{'id':line,'name':LINE_NAMES.get(line,line),'present':sum(mode_counts[line].values())>0,
                 'scheduled_trips_in_period':sum(mode_counts[line].values()),
                 'gtfs_trips_in_period':by_line[line],
                 'rail_trips_in_period':mode_counts[line]['rail'],
                 'bus_trips_in_period':mode_counts[line]['bus'],
                 'unknown_mode_trips_in_period':mode_counts[line]['unknown']} for line in LINES],
       'stations':sorted([dict(r,lines=sorted(r['lines'],key=lambda x:LINES.index(x))) for r in stations.values()],key=lambda x:norm(x['name'])),
       'warnings':errors+([f'Normalización: {len(normalization_issues)} incidencias de fuentes o coincidencias parciales; consultar diagnóstico por servicio. No equivalen a cancelaciones.'] if normalization_issues else [])+([f'GTFS sin servicios identificables de las líneas: {", ".join(l for l in LINES if by_line[l]==0)}'] if any(by_line[l]==0 for l in LINES) else [])+audit['warnings']
    }
    (out/'catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    print('GTFS V2:',len(rows),'recorridos únicos,',len(stations),'estaciones,',len([x for x in LINES if by_line[x]]),'de',len(LINES),'líneas. Periodo:',base,dates[-1], '(incluye día previo para horarios 24:xx)');print('Líneas:',dict(by_line))
    for msg in errors:print('ADVERTENCIA',msg)
    print('Referencia Generalitat:',sum(x['status']=='controles_localizados' for x in audit['lines']),'líneas con puntos de control localizados;',sum(x['status']=='pendiente_contraste' for x in audit['lines']),'pendientes de contraste;',sum(x['status']=='sin_horarios_publicados' for x in audit['lines']),'sin horarios.')
    if catalog['warnings']:print('Cobertura incompleta:',catalog['warnings'])
    return catalog

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--cer-zip');ap.add_argument('--md-zip');ap.add_argument('--skip-md',action='store_true');ap.add_argument('--out',default='data/v2');ap.add_argument('--days',type=int,default=14);ap.add_argument('--date',help='YYYY-MM-DD for repeatable tests')
    ap.add_argument('--pdf-snapshot',type=Path)
    args=ap.parse_args();days=max(1,min(args.days,28))
    cer=Path(args.cer_zip).read_bytes() if args.cer_zip else download(CERCANIAS)
    if args.skip_md:md=None
    else:
        try:md=Path(args.md_zip).read_bytes() if args.md_zip else download(MEDIA_DISTANCIA)
        except Exception as e:print('AVISO GTFS MD inaccesible:',e);md=None
    base=date.fromisoformat(args.date) if args.date else datetime.now(TZ).date()
    # Do not claim a current download validates a historical replay.
    snapshot=json.loads(args.pdf_snapshot.read_text(encoding='utf8')) if args.pdf_snapshot else (
        capture_pdf_snapshot(base) if base==datetime.now(TZ).date() else None)
    if args.pdf_snapshot and not snapshot_hashes(snapshot,base):
        raise SystemExit('PDF snapshot is invalid or does not cover this refresh; refuse to publish.')
    build(cer,md,args.out,days,base,snapshot)
if __name__=='__main__':main()
