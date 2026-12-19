"""District notices for public cafe activities that often use play-session bookings."""
from collections import Counter
from datetime import datetime
from html import unescape
from urllib.parse import urlencode, parse_qs, urlsplit
import json
import re
import time

BASE = "https://umppa.seoul.go.kr/icare/user/bbs/"
DISTRICTS = {"동작구":"11590","영등포구":"11560","관악구":"11620","서초구":"11650","용산구":"11170"}
ROW = re.compile(r'<strong\s+class="cate">([^<]*)</strong>\s*<a\s+href="javascript:opView\(\x27(\d+)\x27\);"\s+class="ellipsis">([^<]+)</a>', re.I)
ANNOUNCEMENT = re.compile(r"프로그램|가치놀이|행사|인형극|공연|오감|음악놀이|영어독서|가족체험|트니트니")
EXCLUDE = re.compile(r"후기|활동사진|현장 스케치|이용수칙|신규회원|강사모집|취소|결강(?!.*보강)|휴관|소독|주차장|마감|분실물|만족도")

# Dates and reporting windows verified in official announcement body or supplied poster alt.
# This is a supplement, not live seat information. Split one-off dates so old dates expire.
VERIFIED = {
    "20261219100310272": (
        "상도2동점","1월 영어신체·원어민 영어 프로그램",
        "보호자 동반 · 해당 놀이체험실 예약",
        [
            ("2027-01-13","16:20","16:45","영어신체 Sword","2024년생~2026년생"),
            ("2027-01-27","16:50","17:15","영어신체 Air Seesaw","2020년생~2023년생"),
            ("2027-01-10","11:30","12:00","원어민 영어 Mini's Robot 1","2024년생~2026년생"),
            ("2027-01-17","12:10","12:40","원어민 영어 Mini's Robot 2","2020년생~2023년생"),
        ],
    ),
    "20261218155459665": (
        "사당2동점","1월 깨비깨비 오감·Hello English 프로그램",
        "프로그램 연령은 원문·지점에 확인 · 해당 놀이체험실 예약 후 현장에서 타임 선택",
        [(f"2027-01-{day}",start,end,title)
          for day,title,slots in [
            ("15","깨비깨비 오감: 꼬마눈사람",(("16:30","17:00"),("17:10","17:40"))),
            ("22","깨비깨비 오감: 공룡의 세계로",(("16:30","17:00"),("17:10","17:40"))),
            ("17","Hello English: Monopoly",(("11:30","11:55"),("12:05","12:30"))),
            ("24","Hello English: Story and Roleplay",(("11:30","11:55"),("12:05","12:30"))),
        ] for start,end in slots],
    ),
    "20261128123352954": (
        "대방동점", "해피 메리윈터 가치놀이",
        "동작키즈카페 대방동점 이용 아동 누구나 · 별도 프로그램 신청 없음 · 재료 소진 시 종료",
        [("2026-12-24","13:30","15:30"),("2026-12-24","16:00","18:00")],
    ),
    "20261218094812713": (
        "상도4동2호점","원어민 영어프로그램 보강",
        "이용 연령은 원문에서 확인 · 해당 놀이체험실 시간 예약 · 두 타임 진행",
        [("2026-12-26","11:10","13:00")],
    ),
    "20261218092946396": (
        "상도1동2호점","영어독서 프로그램",
        "2020년생~2026년생 · 해당 놀이체험실 예약 · 40분씩 두 타임",
        [("2027-01-12","16:10","17:35"),("2027-01-19","16:10","17:35")],
    ),
    "20261218092350142": (
        "상도1동2호점","원어민 영어 프로그램",
        "2020년생~2026년생 · 해당 놀이체험실 예약 · 30분씩 두 타임",
        [("2027-01-10","11:30","12:30"),("2027-01-17","11:30","12:30")],
    ),
    "20261218161400061": (
        "상도4동1호점", "1월 음악놀이·원어민 영어 프로그램",
        "2021년생~2026년생 · 해당 놀이체험실 예약",
        [(f"2027-01-{day}",start,end,title)
          for days,title,slots in [
              (("11","18"),"음악놀이 프로그램",(("16:10","16:35"),("16:45","17:10"))),
              (("16","23"),"원어민 영어 Mini's Robot",(("11:30","11:55"),("12:05","12:30"))),
          ] for day in days for start,end in slots],
    ),
    "20261217104751414": (
        "신대방1동점","1월 미술·원어민 영어 프로그램",
        "2021년생~2027년생 · 해당 놀이체험실 예약",
        [(f"2027-01-{day}",start,end,title)
         for days,start,end,title in [
             (("14","21"),"16:10","17:00","미술프로그램"),
             (("16","23"),"11:10","12:00","원어민 영어 수업"),
         ] for day in days],
    ),
}

def clean(raw):
    return " ".join(unescape(raw).split())

def url_for(id_):
    return BASE+"BD_selectBbs.do?"+urlencode({"q_bbsCode":1028,"q_gubun":"all","q_bbscttSn":id_})

def list_url(district, page=1):
    return BASE+"BD_selectBbsList.do?"+urlencode({"q_bbsCode":1028,"q_gubun":"all","q_atdrcCode":DISTRICTS[district],"q_currPage":page})

def parse_board(html, district):
    for venue,sid,title in ROW.findall(html):
        venue,title=clean(venue),clean(title)
        # District selection can be ignored by the server, so filter the actual source text too.
        if district not in venue or not ANNOUNCEMENT.search(title) or EXCLUDE.search(title):
            continue
        yield {"sid":sid,"venue":venue,"title":title,"district":district,"source":url_for(sid),"posted":sid[0:4]+"-"+sid[4:6]+"-"+sid[6:8]}

def normalize_title(text):
    return re.sub(r"[^0-9a-z가-힣]","",text.lower())

def matched_place(venue, district, data, hint=None):
    key=normalize_title(venue.split("(")[0])
    matches=[]
    for i,p in enumerate(data,1):
        if p.get("district")!=district:
            continue
        n=normalize_title(p["name"].split("(")[0])
        if n==key or (hint and n.endswith(normalize_title(hint))):
            matches.append("kids-"+str(p.get("id") or i))
    return matches[0] if len(matches)==1 else None

def event_rows(sid, pid, venue, default_title, audience, slots, now):
    from collect_programs import SEOUL,record
    for i,slot in enumerate(slots,1):
        d,a,b,*name=slot
        start=datetime.fromisoformat(d+"T"+a).replace(tzinfo=SEOUL)
        end=datetime.fromisoformat(d+"T"+b).replace(tzinfo=SEOUL)
        if end<=start or end<=now:
            continue
        item=record(f"kids-notice-{sid}-{i}",pid or "unlinked-kids-notice-"+sid,name[0] if name else default_title,((name[1]+" · ") if len(name)>1 else "")+audience,(start,end,False),url_for(sid),"kids-notices")
        item.update(venue=venue,status="공식 시설 공지 · 접수 상태는 원문 확인")
        yield item

def from_title_date(notice, html):
    """Require explicit month/day dates in a final title parenthesis, and a single labeled interval."""
    m=re.search(r'\(((?:\d{1,2}/\d{1,2}\s*,\s*)*\d{1,2}/\d{1,2})\)\s*$',notice["title"])
    if not m:
        return None
    i=html.find('class="gallery_title"')
    j=html.find('이전글',i)
    if i<0 or j<0:
        return None
    body=clean(re.sub(r'<[^>]+>',' ',html[i:j]))
    intervals=re.findall(r'(?:시\s*간|일\s*시)\s*[:：]\s*(\d{1,2}:\d{2})\s*[~∼～–-]\s*(\d{1,2}:\d{2})',body)
    if len(intervals)!=1:
        return None
    raw_year=notice["posted"]
    pub=datetime.fromisoformat(raw_year)
    datetime_rows=[]
    for mo,day in [tuple(map(int,x.strip().split("/"))) for x in m[1].split(",")]:
        if mo<1 or mo>12:
            return None
        year=pub.year+(pub.month==12 and mo in (1,2))
        try:
            scheduled=datetime(year,mo,day)
        except ValueError:
            return None
        if not 0 <= (scheduled-pub).days <= 90:
            return None
        datetime_rows.append((scheduled.date().isoformat(),*intervals[0]))
    audience=""
    age=re.search(r'이\s*용\s*연\s*령\s*(?:/\s*인원)?\s*[:：]\s*(\d{2}|20\d{2})\s*(?:년생|년)?\s*[~∼～–-]\s*(\d{2}|20\d{2})\s*년',body)
    if age:
        y=[int(x) if len(x)==4 else 2000+int(x) for x in age.groups()]
        audience=f"{y[0]}년생~{y[1]}년생"
    title=re.sub(r'^\[[^\]]+\]\s*','',notice["title"][:m.start()]).strip()
    title=re.sub(r'^(?:\d{1,2}월\s+)|(?:\s*안내)$',"",title).strip()
    return title,audience,datetime_rows

def get_notices(now):
    # Optional link-only data; do not substitute publication dates for event dates.
    return [x for x in LAST_NOTICES if (now.date()-datetime.fromisoformat(x["posted"]).date()).days <= 45]

LAST_NOTICES = []

def collect_kids_notices(now):
    from collect_programs import WEEK,read
    places=json.loads((WEEK.parent/"data/kids_cafes.json").read_text())
    visible,programs,covered,unknown={},[],set(),Counter()
    served=0
    for district in DISTRICTS:
        for page in (1,2):
            try:
                html=read(list_url(district,page))
                if 'q_bbsCode' not in html:
                    raise ValueError("no recognizable notices")
                if page==1:served+=1
                for n in parse_board(html,district):
                    if 0 <= (now.date()-datetime.fromisoformat(n["posted"]).date()).days<=45:
                        visible[n["sid"]]=n
            except (OSError,ValueError):
                if page==1: unknown["접근하지 못한 "+district]+=1
            time.sleep(.35)
    if not served:
        raise ValueError("Kids notice boards unavailable")
    for sid,(hint,title,audience,slots) in VERIFIED.items():
        n=visible.get(sid)
        if n:
            venue=n["venue"]
        else:
            venue=next((p["name"] for p in places if p.get("district")=="동작구" and normalize_title(p["name"].split("(")[0]).endswith(normalize_title(hint))), "동작구 "+hint)
        pid=matched_place(venue,"동작구",places,hint)
        rows=list(event_rows(sid,pid,venue,title,audience,slots,now))
        if not rows:continue
        if pid:covered.add(pid)
        else:unknown[venue]+=1
        programs.extend(rows)
    # Prefetched titles and source links remain useful even when dates are only in images.
    # Limit detail calls and only parse reliably scoped date syntax.
    detail_candidates=[n for n in visible.values() if n["sid"] not in VERIFIED and re.search(r'\(\d{1,2}/\d{1,2}',n["title"])][:10]
    parsed=set(VERIFIED)
    for n in detail_candidates:
        time.sleep(.25)
        try:
            value=from_title_date(n,read(n["source"]))
        except (OSError,ValueError):
            value=None
        if not value:continue
        title,audience,slots=value
        pid=matched_place(n["venue"],n["district"],places)
        if pid:covered.add(pid)
        else:unknown[n["venue"]]+=1
        programs.extend(event_rows(n["sid"],pid,n["venue"],title,audience,slots,now))
        parsed.add(n["sid"])
    LAST_NOTICES[:] = [n for n in visible.values() if n["sid"] not in parsed]
    return programs,sorted(covered),unknown,sum(1 for _ in visible)
