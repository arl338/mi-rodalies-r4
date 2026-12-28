"""Common source boundary rules. Raw IDs are opaque unless explicitly verified.
Never use a similar name, arbitrary number substring or partial itinerary as
proof of identity. All decisions are deterministic and scope-limited.
"""
from collections import defaultdict

class MissingTable(ValueError):
    """Only a genuinely absent optional GTFS table may be ignored."""

def station_code(raw):
    return str(raw or '').strip()

def calendar_exceptions(rows, parse_date, requested):
    grouped = defaultdict(set)
    for row in rows:
        sid = str(row.get('service_id') or '').strip()
        day = parse_date(row.get('date'))
        if sid and day in requested:
            grouped[sid, day].add(str(row.get('exception_type') or '').strip())
    # Invalid or contradictory exceptions are unknown, never an addition.
    return grouped

def ordered_pdf_coverage(pdf, old, tolerance=60, require_number=True):
    """All printed calls must occur in order, at the same time (within source rounding).
    Additional GTFS calls are acceptable; two witnesses alone are not coverage.
    """
    if pdf.get('l') != old.get('l') or old.get('mode') in ('bus','unknown'):
        return False
    p, q = str(pdf.get('n') or ''), str(old.get('n') or '')
    if require_number and p and q and p.lstrip('0') != q.lstrip('0'):
        return False
    calls = old.get('s', [])
    i = 0
    for code, arr, dep in pdf.get('s', []):
        while i < len(calls):
            c, a, d = calls[i]; i += 1
            if c == code and min(abs(dep-a), abs(dep-d), abs(arr-a), abs(arr-d)) <= tolerance:
                break
        else:
            return False
    return len(pdf.get('s', [])) >= 2

def partial_witness(pdf, old, tolerance=60, require_number=True):
    if pdf.get('l') != old.get('l') or old.get('mode') in ('bus','unknown'):
        return False
    p, q = str(pdf.get('n') or ''), str(old.get('n') or '')
    if require_number and p and q and p.lstrip('0') != q.lstrip('0'):
        return False
    positions = {c[0]:(i,c[2]) for i,c in enumerate(pdf.get('s', []))}
    hits = [positions[c[0]][0] for c in old.get('s', []) if c[0] in positions
            and abs(c[2]-positions[c[0]][1]) <= tolerance]
    return len(hits)>=2 and all(a<b for a,b in zip(hits,hits[1:]))

def select_pdf_rows(rows, existing, tolerance=60, require_number=True, diagnostics=None):
    """Treat partial/ambiguous matches as unresolved, not complete coverage.
    Do not publish a second train if an existing journey may be the same one.
    Each unresolved row is reported with its source and original ID.
    """
    additions=[]
    indexed=defaultdict(list)
    for old in existing:
        indexed[old.get('l')].append(old)
    for pdf in rows:
        candidates=indexed[pdf['l']]
        full=[t for t in candidates if ordered_pdf_coverage(pdf,t,tolerance,require_number)]
        possible=[t for t in candidates if partial_witness(pdf,t,tolerance,require_number)]
        if full or possible:
            if diagnostics is not None and (len(full)!=1 or len(possible)>1):
                diagnostics.append({'source':pdf['src'],'line':pdf['l'],'id':pdf['id'],
                     'reason':'partial_or_ambiguous_match','complete_matches':len(full),
                     'partial_witnesses':len(possible),'printed_calls':len(pdf['s']),
                     'candidate_ids':[t['id'] for t in (possible or full)]})
            continue
        additions.append(pdf)
        indexed[pdf['l']].append(pdf)
    return additions

def validate_pdf_trip(train, stations):
    calls=train.get('s',[])
    if not isinstance(calls,list) or len(calls)<2 or any(
        not isinstance(c,(list,tuple)) or len(c)!=3 or not isinstance(c[0],str)
        or type(c[1]) is not int or type(c[2]) is not int for c in calls):
        return False
    return (len({c[0] for c in calls})==len(calls)
            and all(c[0] in stations and train.get('l') in stations[c[0]].get('reference_lines',[])
                    and c[1]<=c[2] for c in calls)
            and all(a[2]<=b[1] for a,b in zip(calls,calls[1:]))
            and calls[0][2]<calls[-1][1])
