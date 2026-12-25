#!/usr/bin/env python3
"""Reconstruct ONLY verifiable R2 Nord/R2 Sud cells from Rodalies' PDF.

Grid extraction uses the actual x/y coordinates of printed PDF characters,
never OCR, interpolated stop times or a third-party timetable.
Ambiguous commercial patterns, visually exceptional Saturday/Sunday rows,
R11 interleavings and any invalid chronology are excluded.
"""
from __future__ import annotations
import argparse
import hashlib
import io
import json
import math
import re
import urllib.request
from collections import Counter
from datetime import datetime
from pathlib import Path

SOURCE = "https://rodalies.gencat.cat/web/.content/01_Actualitat/2026/12_17_Reduccio_Nadal/R2_2026-a-partir-22.12.26-NADAL.pdf"
ISSUED_ON = "2026-12-22"
VALID_FROM = "2026-12-22"
VALID_THROUGH = "2027-01-06"  # Official Christmas notice; review before renewing.
# Verified ADIF station IDs, in exact official PDF order (left-to-right page 0).
STATIONS = (
    "79200", "79107", "79106", "79105", "79104", "79103", "79102",
    "79101", "79109", "79100", "79007", "79006", "79011", "79005",
    "79004", "79009", "79400", "71802", "71801", "71708", "71707",
    "72400", "71709", "71706", "71705", "71704", "71703", "71701",
    "71700", "71604", "71603", "71602", "71601", "71600",
)
assert len(STATIONS)==34 and len(set(STATIONS))==34
CLOCK=re.compile(r"^([0-2]?\d)[.:]([0-5]\d)$")
GRIDS=((56.1,26.365),(55.7,26.365),(71.23,24.203),(82.326,24.445))

def clock(value: str) -> int:
    match=CLOCK.fullmatch(value)
    if not match or int(match.group(1))>23:raise ValueError("Invalid printed clock "+value)
    return 60*int(match.group(1))+int(match.group(2))

def group_rows(cells):
    """Group same-baseline time words, tolerating tiny glyph/font offsets."""
    rows=[]
    for item in sorted(cells,key=lambda x:(x["y"],x["x"])):
        if not rows or item["y"]-rows[-1][-1]["y"]>0.70:
            rows.append([item])
        else:
            rows[-1].append(item)
    return rows

def parse_row(page_index, row, highlighted=False):
    COLUMN_ZERO,COLUMN_STEP=GRIDS[page_index]
    if len(row)<3 or highlighted:return None,"too_short_or_calendar_exception"
    order=STATIONS if page_index%2==0 else STATIONS[::-1]
    cells={}
    for item in row:
        col=round((item["x"]-COLUMN_ZERO)/COLUMN_STEP)
        if not 0<=col<34 or abs(item["x"]-(COLUMN_ZERO+col*COLUMN_STEP))>1.55:
            return None,"column_ambiguous"
        if col in cells:return None,"duplicated_column"
        cells[col]=clock(item["time"])
    if len(cells)<3:return None,"too_few_cells"
    codes=[order[i] for i in sorted(cells)]
    if "72400" in codes and not any(code in
            {"71704","71703","71701","71700","71604","71603","71602","71601","71600"}
            for code in codes):
        line="R2N"
    elif "79400" in codes and "72400" not in codes and any(code in
            {"71706","71705","71704","71703","71701","71700","71604",
             "71603","71602","71601","71600"} for code in codes):
        line="R2S"
    else:
        return None,"not_unambiguously_R2N_or_R2S"
    pairs=[]
    offset=0
    last=None
    for i in sorted(cells):
        minute=cells[i]+offset
        if last is not None and minute<last-720:
            minute+=1440
            offset+=1440
        if last is not None and minute<=last:return None,"nonmonotone_clock"
        last=minute
        pairs.append([order[i],minute])
    return {"line":line,"calendar":"weekday" if page_index<2 else "weekend",
            "direction":"forward" if page_index%2==0 else "reverse",
            "source_page":page_index+1,
            "printed_y":round(sum(x["y"] for x in row)/len(row),2),
            "stops":pairs},None

def exception_rectangles(page):
    """The PDF legend maps yellow to no service Dec 25; pink/lilac
    designate Sunday/holiday patterns. Inspect individual cell rectangles,
    never the enclosing rectangle of a compound drawing."""
    output=[]
    for d in page.get_drawings():
        f=d.get("fill")
        if not f: continue
        r,g,b=f
        label=("no_dec25" if r>.95 and g>.95 and .75<b<.9
               else "sunday_holiday" if r>.8 and .65<g<.9 and .7<b<.9
               else None)
        if label:
            output.extend((label,item[1]) for item in d["items"]
                          if item[0]=="re" and item[1].y0>575 and item[1].y1<2410)
    return output

def row_exception(row,rects):
    labels=[]
    for cell in row:
        labels.append({label for label,rect in rects
                       if rect.x0<=cell["x"]<=rect.x1 and rect.y0<=cell["y"]<=rect.y1})
    marked=set().union(*labels)
    if not marked:return "none"
    # Mixed markings could indicate part of a route runs differently;
    # reject those rows rather than extrapolate.
    if len(marked)!=1 or any(x!=marked for x in labels):return "ambiguous"
    return next(iter(marked))

def extract(raw:bytes):
    import fitz
    document=fitz.open(stream=raw,filetype="pdf")
    if len(document)!=4:
        raise ValueError("Expected 4 pages; official PDF was changed and needs re-audit")
    if hashlib.sha256(raw).hexdigest() != "480763390eeed88c731752a99abb57079baa471fdfa27c5c383501bee677bca6":
        raise ValueError("R2 PDF content changed; manual column/calendar audit required")
    services=[];stats={}
    for pageno,page in enumerate(document):
        if not 950<=page.rect.width<=1000 or not 2500<=page.rect.height<=2600:
            raise ValueError("Official R2 PDF grid geometry changed")
        cells=[]
        # Tight weekend typography merges several clocks into a "word";
        # recover each printed clock from its original glyph bounding boxes.
        for block in page.get_text("rawdict")["blocks"]:
            for line in block.get("lines",[]):
                chars=[c for span in line["spans"] for c in span["chars"]]
                txt="".join(c["c"] for c in chars)
                for m in re.finditer(r"[0-2]?\d[.:][0-5]\d",txt):
                    boxes=[c["bbox"] for c in chars[m.start():m.end()]]
                    x=(min(b[0] for b in boxes)+max(b[2] for b in boxes))/2
                    y=(min(b[1] for b in boxes)+max(b[3] for b in boxes))/2
                    if 575<=y<=(2406 if pageno==3 else 2410):
                        cells.append({"x":x,"y":y,"time":m.group()})
        groups=group_rows(cells)
        rects=exception_rectangles(page) if pageno>=2 else []
        reasons=Counter()
        for row in groups:
            y=sum(x["y"] for x in row)/len(row)
            exception=row_exception(row,rects)
            # Pink/lilac rows contain regional Sunday/holiday interleavings:
            # never infer branch service in such rows.
            record,error=parse_row(pageno,row,highlighted=exception in {"ambiguous","sunday_holiday"})
            if error:reasons[error]+=1;continue
            record["id"]=f'r2-{pageno+1}-{round(y*10)}'
            record["exception"]=exception
            services.append(record)
        stats[pageno+1]={"raw_clock_cells":len(cells),"rows":len(groups),
                          "admitted":sum(x["source_page"]==pageno+1 for x in services),
                          "excluded":dict(reasons)}
    summary=Counter((x["line"],x["calendar"]) for x in services)
    result={"schema":1,"source":SOURCE,"issued_on":ISSUED_ON,
            "verified_against_printed_column_headers":"2026-12-25",
            "valid_from":VALID_FROM,"valid_through":VALID_THROUGH,
            "document_sha256":hashlib.sha256(raw).hexdigest(),
            "station_columns_forward":list(STATIONS),
            "calendar_caveat":"22/12/2026–06/01/2027 Christmas timetable. Yellow rows excluded December 25. Pink/lilac or mixed markings excluded.",
            "counts":{f"{line}:{cal}":count for (line,cal),count in summary.items()},
            "stats":stats,"services":services}
    return result

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--out",required=True)
    ap.add_argument("--pdf",help="Local copy of the exact reviewed source")
    args=ap.parse_args()
    if args.pdf:
        raw=Path(args.pdf).read_bytes()
    else:
        req=urllib.request.Request(SOURCE,headers={"User-Agent":"MiRodalies-R2-source-audit/1.0"})
        with urllib.request.urlopen(req,timeout=45) as resp:
            raw=resp.read(8*1024*1024)
    if not raw.startswith(b"%PDF"):raise ValueError("Official R2 source not a PDF")
    result=extract(raw)
    output=Path(args.out);output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    print("PDF SHA256",result["document_sha256"])
    print("ROWS",len(result["services"]),"COUNTS",json.dumps(result["counts"],sort_keys=True))
    print("STATS",json.dumps(result["stats"],sort_keys=True))
    for item in result["services"][:13]:
        print("SAMPLE",json.dumps(item,ensure_ascii=False))

if __name__=="__main__":main()
