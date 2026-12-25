"""Verified R2 Nord/R2 Sud schedules extracted from official Rodalies PDF cells.

Unlike an unstructured PDF-to-text scrape, every scheduled stop has exact
printed horizontal column position and vertical train row (page/y). This
module NEVER generates intermediate stop times. It does not infer train
numbers, observed positions, operation during strikes or special holidays.
"""
from __future__ import annotations
import json
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
from extract_official_r2 import SOURCE, STATIONS, VALID_FROM, VALID_THROUGH
from service_calendar import weekend_template

REFERENCE = Path(__file__).resolve().parents[1]/"data/reference/r2_official_timetable.json"
TZ=ZoneInfo("Europe/Madrid")
COAST={"71704","71703","71701","71700","71604","71603","71602","71601","71600"}
SOUTH=COAST | {"71706","71705"}

def load_reference(path=REFERENCE):
    obj=json.loads(Path(path).read_text(encoding="utf8"))
    if (obj.get("schema")!=1 or obj.get("source")!=SOURCE
       or obj.get("valid_from")!=VALID_FROM or obj.get("valid_through")!=VALID_THROUGH
       or obj.get("document_sha256")!="480763390eeed88c731752a99abb57079baa471fdfa27c5c383501bee677bca6"
       or tuple(obj.get("station_columns_forward",[]))!=STATIONS):
        raise ValueError("Official R2 source reference is absent, changed or unaudited")
    counts={("R2N","weekday"):0,("R2N","weekend"):0,
            ("R2S","weekday"):0,("R2S","weekend"):0}
    unique=set()
    for row in obj.get("services",[]):
        line,cal,page=row["line"],row["calendar"],row["source_page"]
        if (line,cal) not in counts or not isinstance(page,int) or page not in (1,2,3,4):
            raise ValueError("Official R2 timetable line/day/page invalid")
        if cal != ("weekday" if page<=2 else "weekend"):
            raise ValueError("Published R2 calendar does not match PDF page")
        if row.get("direction")!=("forward" if page%2 else "reverse"):
            raise ValueError("Published R2 route direction does not match PDF")
        rid=row.get("id")
        if not rid or rid in unique: raise ValueError("Duplicated official R2 PDF row")
        unique.add(rid)
        calls=row["stops"]
        if len(calls)<3 or len({stop for stop,_ in calls})!=len(calls):
            raise ValueError("Official R2 PDF service has missing/repeated stops")
        if any(not isinstance(minutes,int) or minutes<0 or minutes>=1800 for _,minutes in calls):
            raise ValueError("Invalid official R2 printed clock")
        positions={code:i for i,code in enumerate(STATIONS if page%2 else STATIONS[::-1])}
        if any(code not in positions for code,_ in calls):
            raise ValueError("Unknown official PDF station code")
        if any(positions[calls[i][0]]>=positions[calls[i+1][0]]
               or calls[i][1]>=calls[i+1][1] for i in range(len(calls)-1)):
            raise ValueError("R2 PDF times/station columns are not monotonically ordered")
        codes={code for code,_ in calls}
        if line=="R2N" and ("72400" not in codes or codes & COAST):
            raise ValueError("Unverified R2 Nord branch assignment")
        if line=="R2S" and ("79400" not in codes or "72400" in codes or not codes & SOUTH):
            raise ValueError("Unverified R2 Sud branch assignment")
        if row.get("exception") not in {"none","no_dec25"} or (cal=="weekday" and row["exception"]!="none"):
            raise ValueError("Invalid R2 PDF service exception")
        counts[line,cal]+=1
    if counts!={("R2N","weekday"):74,("R2N","weekend"):71,
               ("R2S","weekday"):135,("R2S","weekend"):133}:
        raise ValueError("R2 official timetable extraction differs from reviewed grid")
    if sum(counts.values()) != len(obj["services"]):
        raise ValueError("R2 service count mismatch")
    return obj

def materialize_day(day, ref):
    if not date.fromisoformat(ref["valid_from"])<=day<=date.fromisoformat(ref["valid_through"]):
        return []
    cal=weekend_template(day)
    midnight=datetime.combine(day,time.min,tzinfo=TZ)
    output=[]
    for row in ref["services"]:
        if row["calendar"]!=cal:continue
        if day.isoformat()=="2026-12-25" and row["exception"]=="no_dec25":continue
        stops=[]
        for code,minute in row["stops"]:
            ts=int((midnight+timedelta(minutes=minute)).timestamp())
            stops.append([code,ts,ts])
        output.append({"id":f"r2-official-{row['id']}-{day.isoformat()}",
                       "n":"","l":row["line"],"src":"official-r2-pdf",
                       "dest":stops[-1][0], "s":stops,
                       "mode":"rail",
                       "scope":"R2N/R2S: horario oficial PDF 22/12/2026, "
                               "sin confirmación de circulación ni cambios por huelga"})
    return output

def same_service(pdf,other):
    """Match the entire ordered station list, and every printed clock.
    The printed minute may be arrival or departure; reject >2 minute
    discrepancies. No inferred stops, route or train numbers.
    """
    if other.get("mode")!="rail" or other.get("l") not in ("R2",pdf["l"]):
        return False
    if len(pdf["s"])!=len(other.get("s",[])):return False
    return all(code==other_code and min(abs(ts-arr),abs(ts-dep))<=120
               for (code,_a,ts),(other_code,arr,dep) in zip(pdf["s"],other["s"]))

def reconcile_day(day,existing,ref):
    """Relabel a *unique* GTFS match using a reviewed dated branch row.

    Keep GTFS identifiers, arrivals/departures, source and all calls. A
    PDF-only row is not added when the production GTFS does not corroborate
    it (e.g. Christmas Eve has further reductions). Generic trips with no
    unique match stay R2, preserving the complete feed without duplication.
    """
    candidates=[t for t in existing if t.get("l") in {"R2","R2N","R2S"}
                and t.get("mode")=="rail"]
    matches=[]
    for pdf in materialize_day(day,ref):
        eligible=[i for i,t in enumerate(candidates) if same_service(pdf,t)]
        matches.append((pdf,eligible))
    from collections import Counter
    used=Counter(i for pdf,indices in matches for i in indices)
    result=Counter()
    for pdf,indices in matches:
        if len(indices)!=1 or used[indices[0]]!=1:
            result["unmatched_or_ambiguous"]+=1
            continue
        train=candidates[indices[0]]
        train.setdefault("gtfs_label",train["l"])
        train["l"]=pdf["l"]
        train["r2_branch_source"]={"source":"official-r2-pdf","row":pdf["id"],
                                   "valid_on":day.isoformat(),
                                   "max_clock_difference_seconds":max(
                                        min(abs(ts-arr),abs(ts-dep))
                                        for (_code,_a,ts),(_code2,arr,dep)
                                        in zip(pdf["s"],train["s"]))}
        result[pdf["l"]]+=1
    result["unclassified_R2"]=sum(t["l"]=="R2" for t in candidates)
    return dict(result)

def supplement_day(day,existing,ref):
    # Legacy builder API: no duplicate PDF rows are appended.
    reconcile_day(day,existing,ref)
    return []

def metadata(ref,counts):
    return {"source":ref["source"],"document_sha256":ref["document_sha256"],
            "issued_on":ref["issued_on"],"valid_from":ref["valid_from"],
            "valid_through":ref["valid_through"],
            "weekday_template_count":sum(x["calendar"]=="weekday" for x in ref["services"]),
            "weekend_template_count":sum(x["calendar"]=="weekend" for x in ref["services"]),
            "counts_by_day":counts, "source_cells_per_page":ref["stats"],
            "matching_rule":"Unique full ordered stop list + every printed time within 120s of GTFS arrival or departure; both directions; rail only.",
            "note":"Printed Rodalies PDF calls, without guessed intermediate stops. "
                   "Branches assigned solely to unique complete GTFS/PDF matches during the reviewed Christmas window. "
                   "Unmatched rows retain generic R2; PDF-only rows are not appended. Strike and service changes require separate verification."}
