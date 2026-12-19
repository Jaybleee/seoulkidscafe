"""Collect only public program metadata; write a portable, checked snapshot."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import urlopen, Request
import hashlib
import json
import re
import sys
import time
import unicodedata

WEEK = Path(__file__).resolve().parent
SEOUL = timezone(timedelta(hours=9))
CITY = "https://umppa.seoul.go.kr/icare/user/kidsCafeProgrm/"
KIDS = CITY + "BD_selectKidsCafeProgrmList.do"
DONGJAK = "https://lib.dongjak.go.kr/dj/module/teach/"
DJ = DONGJAK + "index.do?menu_idx=32"
# Provider identifiers are used rather than loose title/address matching.
DJ_PLACES = {"phlib0003": "library-dongjak-english-maru", "phlib0011": "library-dongjak-kkamangdol-lib", "phlib0010": "library-dongjak-ys", "phlib0001": "library-dongjak-solbat", "phlib0005": "library-dongjak-saemteo", "phlib0006": "library-dongjak-yaksu", "phlib0012": "library-dongjak-nuri", "phlib0013": "library-dongjak-haetsal"}
CULTURE = "https://culture.seoul.go.kr/culture/culture/cultureEvent/"
PAGE_LIMIT = 7
PAGE_SIZE = 100
DAY = r"\d{4}[-./]\s*\d{1,2}[-./]\s*\d{1,2}"
CLOCK = r"(?<!\d)\d{1,2}:\d{2}"
clean = lambda value: " ".join(value.split())

def name_key(value):
    return "".join(c for c in unicodedata.normalize("NFKC", value).casefold() if c.isalnum())

class Rows(HTMLParser):
    """Read real table cells and the named spans/links, not commented-out duplicates."""
    def __init__(self):
        super().__init__()
        self.rows, self.row, self.cell, self.mark = [], None, None, None

    def handle_starttag(self, tag, pairs):
        a = dict(pairs)
        if tag == "tr":
            self.row = []
        elif tag == "td" and self.row is not None:
            self.cell = {"text": [], "marks": []}
        elif self.cell is not None and tag in ("a", "span", "dd"):
            cls = a.get("class", "").split()
            if any(c in ("cate","pg_lable02","codeName","con","detail-btn") for c in cls) or "fnDetail(" in a.get("onclick", ""):
                self.mark = (tag,a,[])
        elif self.cell is not None and tag == "br":
            self.handle_data(" ")

    def handle_data(self, data):
        if self.cell is not None:
            self.cell["text"].append(data)
        if self.mark:
            self.mark[2].append(data)

    def handle_endtag(self, tag):
        if self.mark and tag == self.mark[0] and self.cell is not None:
            self.cell["marks"].append((self.mark[1],clean("".join(self.mark[2]))))
            self.mark = None
        if tag == "td" and self.cell is not None and self.row is not None:
            self.cell["text"] = clean("".join(self.cell["text"]))
            self.row.append(self.cell)
            self.cell = self.mark = None
        elif tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row = self.cell = self.mark = None

def rows(html):
    p=Rows()
    p.feed(html)
    return p.rows

def has_class(cell, cls):
    return [(a,t) for a,t in cell["marks"] if cls in a.get("class","").split()]

def dates(text):
    dd = [tuple(map(int, re.findall(r"\d+",d))) for d in re.findall(DAY,text)]
    tt = [tuple(map(int,t.split(":"))) for t in re.findall(CLOCK,text)]
    if not dd:
        return None
    try:
        first = datetime(*dd[0],*(tt[0] if tt else (0,0)),tzinfo=SEOUL)
        last = datetime(*dd[-1],*(tt[1] if len(tt)>1 else (23,59)),tzinfo=SEOUL)
        if last < first:
            return None
        return first, last, not tt
    except ValueError:
        return None

def record(key, place, title, audience, period, source, owner):
    start,end,all_day=period
    return dict(id=key,place=place,title=title,audience=audience,start=start.isoformat(),end=end.isoformat(),source=source,provider=owner,allDay=all_day)

def kids_names(entries):
    names={}
    for i,x in enumerate(entries,1):
        for title in [x["name"], x["name"].split("(")[0]]:
            key=name_key(title)
            if key:
                names.setdefault(key,set()).add("kids-"+str(x.get("id") or i))
    return {key:next(iter(ids)) for key,ids in names.items() if len(ids)==1}

def kids_rows(html,names,now):
    events,seen,unmatched=[],set(),Counter()
    for row in rows(html):
        if len(row)!=6: continue
        title = [(a,t) for a,t in row[1]["marks"] if "fnDetail(" in a.get("onclick","")]
        venue = has_class(row[1],"cate")
        if not title or not venue: continue
        action,t = title[0]
        raw=re.search(r"fnDetail\(['\"](\d+)['\"]\)",action.get("onclick",""))
        if not raw: continue
        sid=raw[1]
        seen.add(sid)
        period=dates(row[2]["text"])
        if not period or period[1]<=now: continue
        name=venue[0][1]
        place=names.get(name_key(name)) or names.get(name_key(name.split("(")[0]))
        if not place:
            unmatched[name]+=1
            place="unlinked-kids-"+hashlib.sha256(name_key(name).encode()).hexdigest()[:16]
        age=has_class(row[1],"pg_lable02")
        url=CITY+"BD_selectKidsCafeProgrm.do?"+urlencode({"q_progrmSn":sid})
        events.append(dict(record("kids-program-"+sid,place,t,age[0][1] if age else "",period,url,"seoul-kids"),venue=name,district=(re.search(r"[가-힣]{1,7}구(?=\s)",name) or [""])[0],
          status=("접수 전" if dates(row[3]["text"]) and dates(row[3]["text"])[0]>now else row[5]["text"])))
    return events,seen,unmatched

def dj_rows(html,now):
    events,seen,unmatched=[],set(),Counter()
    for row in rows(html):
        if len(row)!=7: continue
        venue=has_class(row[0],"codeName")
        title=has_class(row[2],"detail-btn")
        if not venue or not title: continue
        a,t=title[0]
        group,cat,sid=[a.get("keyvalue"+str(i),"") for i in (1,2,3)]
        if not all(x.isdigit() for x in (group,cat,sid)): continue
        seen.add(sid)
        period=dates(row[5]["text"])
        if not period or period[1]<=now: continue
        place=next((DJ_PLACES[x] for x in venue[0][0]["class"].split() if x in DJ_PLACES),None)
        if not place:
            unmatched[venue[0][1]]+=1
            continue
        meta=[v.split(":",1)[1].strip() for _,v in has_class(row[2],"con") if ":" in v]
        url=DONGJAK+"detail.do?"+urlencode(dict(menu_idx=32,group_idx=group,category_idx=cat,teach_idx=sid))
        key="english-maru-weekend-20261226" if place.endswith("english-maru") and period[0].date().isoformat()=="2026-12-26" and "마루네 주말극장" in t else "dongjak-program-"+sid
        events.append(record(key,place,t," · ".join(meta),period,url,"dongjak"))
    return events,seen,unmatched

def read(url, form=None):
    body=urlencode(form).encode() if form else None
    with urlopen(Request(url,data=body,headers={"User-Agent":"KidsWeekPrograms/1.0 (public program calendar)"}),timeout=12) as res:
        if urlsplit(res.url).netloc != urlsplit(url).netloc:
            raise ValueError("Unexpected redirect")
        raw=res.read(7_000_001)
        if len(raw)>7_000_000: raise ValueError("Response too large")
        return raw.decode(res.headers.get_content_charset() or "utf-8",errors="replace")

def targeted_kids(now, names, district, code):
    """The global recent window can move; exhaust the official district list instead."""
    events, visited, unmatched = [], set(), Counter()
    for page in range(1, 41):
        if page>1: time.sleep(.15)
        html=read(KIDS+"?"+urlencode({"q_atdrcCode":code,"q_rowPerPage":PAGE_SIZE,"q_currPage":page}))
        count=re.search(r"전체\s*([\d,]+)건\s*\(\d+페이지\s*/\s*전체\s*(\d+)페이지\)",html)
        if not count:
            raise ValueError("District listing count missing: "+district)
        total, pages=[int(x.replace(",","")) for x in count.groups()]
        data,ids,unknown=kids_rows(html,names,now)
        if ids & visited or (not ids and total):
            raise ValueError("District pagination repeated or empty: "+district)
        visited.update(ids)
        # Use the portal's validated district query and the verified directory mapping.
        for event in data:
            event["district"]=district
        events.extend(data);unmatched.update(unknown)
        if page>=pages:
            if len(visited)!=total:
                raise ValueError("District page count changed during scan: "+district)
            return events,visited,unmatched
    raise ValueError("District page limit reached: "+district)


def collect_kids(now):
    records=json.loads((WEEK.parent/"data/kids_cafes.json").read_text())
    names=kids_names(records)
    covered=sorted({"kids-"+str(x.get("id") or i) for i,x in enumerate(records,1) if urlsplit(x.get("reserve_url","")).hostname=="umppa.seoul.go.kr"})
    events,visited,unmatched=[],set(),Counter()
    for page in range(1,PAGE_LIMIT+1):
        if page>1: time.sleep(0.5)
        html=read(KIDS+"?"+urlencode({"q_rowPerPage":PAGE_SIZE,"q_currPage":page}))
        data,tokens,unknown=kids_rows(html,names,now)
        if not tokens or visited.intersection(tokens):
            raise ValueError("Kids list structure or pagination changed")
        visited.update(tokens);events.extend(data);unmatched.update(unknown)
        if len(tokens)<PAGE_SIZE: break
    from kids_notices import DISTRICTS
    by_id={e["id"]:e for e in events}
    with ThreadPoolExecutor(max_workers=2) as pool:
        for data, scanned, unknown in pool.map(lambda kv:targeted_kids(now,names,*kv), DISTRICTS.items()):
            for event in data: by_id[event["id"]]=event
            visited.update(scanned)
    unmatched=Counter(e.get("venue","") for e in by_id.values() if e["place"].startswith("unlinked-kids-"))
    return list(by_id.values()),covered,unmatched,len(visited)

def collect_dongjak(now):
    events,visited,unmatched=dj_rows(read(DJ),now)
    if not visited: raise ValueError("Dongjak list structure changed")
    return events,sorted(DJ_PLACES.values()),unmatched,len(visited)

def culture_places():
    entries={}
    for kind,filename in (("museum","museums"),("library","libraries")):
        for i,p in enumerate(json.loads((WEEK.parent/"data"/(filename+".json")).read_text()),1):
            k=name_key(p["name"])
            entries.setdefault(k,set()).add(kind+"-"+str(p.get("id") or i))
    return {k:next(iter(v)) for k,v in entries.items() if len(v)==1}

def culture_rows(html,names,now):
    # Public CMS emits one anchor and three named fields per result card.
    pattern=r'<a\s+href="/culture/culture/cultureEvent/view[.]do[?]cultcode=(\d+)[^"]*"[^>]*>(.*?)</a>'
    result,seen=[],set()
    def field(card,tag,klass):
        m=re.search(r'<'+tag+r'\s+class="'+klass+r'"[^>]*>(.*?)</'+tag+'>',card,re.S)
        return clean(unescape(re.sub(r'<[^>]+>',' ',m[1]))) if m else ""
    for m in re.finditer(pattern,html,re.S):
        sid,card=m.groups()
        title=field(card,"p","tit")
        place=field(card,"p","place")
        period=dates(field(card,"div","date"))
        if not title or not place or not period:continue
        seen.add(sid)
        if period[1]<=now:continue
        # Only associate exact unambiguous venue names. Don't clutter the family feed with unrelated venues.
        pid=names.get(name_key(place))
        if not pid:continue
        url=CULTURE+"view.do?"+urlencode(dict(cultcode=sid,menuNo=200110))
        result.append(dict(record("seoul-culture-"+sid,pid,title,"",period,url,"seoul-culture"),venue=place))
    return result,seen

def collect_culture(now):
    names=culture_places()
    events,seen=[],set()
    for page in range(1,31):
        if page>1:time.sleep(0.5)
        html=read(CULTURE+"eventList.do?viewType=CONTBODY",dict(pageIndex=page,menuNo=200110,isSearched="Y",sdate=now.date().isoformat(),edate=(now.date()+timedelta(days=45)).isoformat()))
        data,ids=culture_rows(html,names,now)
        if seen.intersection(ids):raise ValueError("Seoul Culture pagination changed")
        if not ids:
            if page==1:raise ValueError("Seoul Culture list structure changed")
            break
        seen.update(ids);events.extend(data)
        count=re.search(r"""totalCnt['"]\)[.]text\(['"](\d+)""",html)
        if count and len(seen)>=int(count[1]):break
    # This regional directory does not certify that all programs for any given venue are listed.
    return events,sorted({e["place"] for e in events}),Counter(),len(seen)

def read_snapshot(path):
    if not path.exists(): return {"sources":{},"events":[]}
    try:
        data=json.loads(path.read_text())
    except (OSError, ValueError):
        return {"sources":{},"events":[]}
    return data if isinstance(data,dict) and isinstance(data.get("sources"),dict) and isinstance(data.get("events"),list) else {"sources":{},"events":[]}


def last_known(primary, bundled):
    """Keep the newest successful result per source, even when a source is absent from remote."""
    result={"sources":{},"events":[]}
    for key in primary["sources"].keys() | bundled["sources"].keys():
        def timestamp(source):
            return source.get("checkedAt") or source.get("checked") or ""
        a,b=primary["sources"].get(key,{}),bundled["sources"].get(key,{})
        source=primary if not b or (a and timestamp(a)>=timestamp(b)) else bundled
        result["sources"][key]=source["sources"][key]
        result["events"].extend(e for e in source["events"] if e["provider"]==key)
    return result


def main():
    dest=Path(sys.argv[1]) if len(sys.argv)>1 else WEEK/"programs.json"
    remote,bundled=read_snapshot(dest),read_snapshot(WEEK/"programs.json")
    previous=last_known(remote,bundled)
    now=datetime.now(SEOUL)
    new={"version":1,"sources":{},"events":[]}
    successes=0
    from regional_programs import providers
    available=[("seoul-kids",collect_kids),("dongjak",collect_dongjak),("seoul-culture",collect_culture),*providers()]
    from kids_notices import collect_kids_notices,get_notices
    def board(at):
        result=collect_kids_notices(at)
        return (*result,[dict(n,published=n["posted"]) for n in get_notices(at)])
    available.append(("kids-notices",board))
    from posters import enrich,carry_cached,prepare_engine
    from book_discoveries import update_book_discoveries
    book_previous=remote.get("bookRecommendations")
    if not isinstance(book_previous,dict) or book_previous.get("version")!=1:
        seed_path=WEEK.parent/"books"/"discoveries-seed.json"
        try: book_previous=json.loads(seed_path.read_text(encoding="utf-8"))
        except (OSError,ValueError): book_previous={}
    with ThreadPoolExecutor(max_workers=6) as pool:
        engine=pool.submit(prepare_engine)
        books_job=pool.submit(update_book_discoveries,book_previous)
        jobs=[(key,pool.submit(fn,now)) for key,fn in available]
    for key,job in jobs:
        try:
            events,covers,unknown,scanned,*extra=job.result()
            new["sources"][key]={"checked":now.date().isoformat(),"checkedAt":now.isoformat(timespec="seconds"),"places":covers,"scanned":scanned,"unmatched":sum(unknown.values()),"notices":extra[0] if extra else []}
            new["events"].extend(events);successes+=1
            print(f"{key}: {scanned} rows, {len(events)} upcoming, {sum(unknown.values())} not linked to map")
            if unknown:print("Unmatched venues: "+", ".join(unknown.keys()))
        except (OSError,ValueError) as e:
            print(f"{key}: source unavailable ({type(e).__name__}); retaining last result.",file=sys.stderr)
            if key in previous["sources"]:
                new["sources"][key]=dict(previous["sources"][key],stale=True,attemptedAt=now.isoformat(timespec="seconds"))
                new["events"].extend(e for e in previous["events"] if e["provider"]==key and datetime.fromisoformat(e["end"])>now)
            else:
                new["sources"][key]={"checked":now.date().isoformat(),"places":[],"scanned":0,"unmatched":0,"notices":[],"stale":True,"unavailable":True,"attemptedAt":now.isoformat(timespec="seconds")}
    try:
        book_snapshot=books_job.result()
        new["bookRecommendations"]=book_snapshot
        for key,status in book_snapshot.get("sourceStatus",{}).items():
            print(f"book-recommendations {key}: {status.get('state','unknown')}, {status.get('new',0)} new, {status.get('total',0)} accumulated")
    except Exception as e:
        print(f"book-recommendations: retaining previous snapshot ({type(e).__name__})",file=sys.stderr)
        new["bookRecommendations"]=book_previous
    if not successes: raise SystemExit("No successful program sources; snapshot left unchanged")
    distinct={}
    # Keep the detailed official program when a verified blog duplicates its same occurrence URL.
    for e in reversed(new["events"]):
        distinct[(e["source"],e["start"])]=e
    new["events"]=sorted({e["id"]:e for e in distinct.values()}.values(),key=lambda e:(e["start"],e["id"]))
    carry_cached(previous,remote,bundled)
    enrich(new,previous,now,engine=engine.result() or "")
    temporary=dest.with_name(dest.name+".tmp")
    temporary.write_text(json.dumps(new,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    temporary.replace(dest)

if __name__=="__main__": main()
