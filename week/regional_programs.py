"""Official program tables and public blog feeds for five neighborhoods."""
from collections import Counter
from datetime import date,timedelta
from email.utils import parsedate_to_datetime
from html import unescape
from urllib.parse import urlencode,urlsplit
from xml.etree import ElementTree as ET
import hashlib
import json
import re
import time

GW="https://lib.gwanak.go.kr/galib/"
YD="https://www.ydplib.or.kr/intro/"
YS="https://www.yslibrary.or.kr/"
SEOCHO="https://www.seocholib.or.kr/"
BLOGS={
 "djmaru6750":("동작영어마루도서관","동작구","library-dongjak-english-maru"),
 "kplm2020":("김영삼도서관","동작구","library-dongjak-ys"),
 "sdbnuri":("신대방누리도서관","동작구","library-dongjak-nuri"),
 "daul_lib":("다울작은도서관","동작구",""),
 "gwanakcf":("관악문화재단","관악구",""),
 "ydp_library":("영등포구립도서관","영등포구",""),
}

def txt(value):
    return " ".join(unescape(re.sub(r"<[^>]+>"," ",value)).split())

def get(pattern,body):
    m=re.search(pattern,body,re.S|re.I)
    return txt(m[1]) if m else ""

def table_fields(html,pairs):
    return {txt(k):txt(v) for k,v in re.findall(pairs,html,re.S|re.I)}

def ids(html):
    return list(dict.fromkeys(re.findall(r"""onclick\s*=\s*"[^"]*?fnDetail\(['"](\d+)['"]\)""",html,re.I)))

def regional_record(provider,key,venue,title,age,period,link,district,place="",status=""):
    from collect_programs import WEEK,name_key,record
    if not place:
        dataset=json.loads((WEEK.parent/"data/libraries.json").read_text())
        candidates=[f"library-{x.get('id') or i}" for i,x in enumerate(dataset,1) if x.get("district")==district and name_key(x.get("name",""))==name_key(venue)]
        place=candidates[0] if len(candidates)==1 else "unlinked-library-"+hashlib.sha256((district+venue).encode()).hexdigest()[:12]
    return dict(record(provider+"-"+str(key),place,title,age,period,link,provider),venue=venue,district=district,status=status)

def period_of(date,time_="",_join=True):
    from collect_programs import dates
    date=re.sub(r"(?<![\d.])(\d{2})[.]\s*(\d{1,2})[.]\s*(\d{1,2})",r"20\1.\2.\3",date)
    time_=re.sub(r"(\d{1,2})\s*시\s*(\d{1,2})\s*분", lambda m:f"{int(m[1]):02}:{int(m[2]):02}",time_)
    date=re.sub(r"(\d{1,2})\s*시\s*(\d{1,2})\s*분", lambda m:f"{int(m[1]):02}:{int(m[2]):02}",date)
    if "종일" in time_ or "운영시간" in time_:time_=""
    return dates(date+" "+time_)

def title_preview(html):
    return get(r'<p class="tit"[^>]*>(.*?)</p>',html)

def gw_detail(html,key):
    f=table_fields(html,r"<strong>\s*(일정|시간|장소|대상)\s*</strong>\s*<span>(.*?)</span>")
    venue=get(r'<span class="lib[^"]*">\s*(.*?)</span>',html)
    venue="그림숲그림책작은도서관" if venue=="자치회관" and "[그림숲]" in title_preview(html) else venue
    venue=next((v for k,v in {"관악중앙":"관악중앙도서관","그림숲":"그림숲 그림책 작은도서관","글빛정보":"글빛정보도서관","낙성대공원":"낙성대공원도서관","조원":"조원도서관","은천동":"은천동작은도서관","삼성":"삼성작은도서관"}.items() if venue==k),venue)
    if venue and not ("도서관" in venue or "그림숲" in venue):venue+="도서관"
    title=get(r'<p class="tit"[^>]*>(.*?)</p>',html)
    period=period_of(f.get("일정",""),f.get("시간",""))
    if not period or not venue or not title:return None
    age=f.get("대상","").strip(" /")
    return regional_record("gwanak-libraries",key,venue,title,age,period,GW+"program/lectureDetail.do?"+urlencode({"lectureIdx":key}),"관악구")

def yd_detail(html,key):
    f=table_fields(html,r'<th\b[^>]*>\s*(도서관|강좌명|대상|강좌기간|강좌시간|강좌장소)\s*</th>\s*<td\b[^>]*>(.*?)</td>')
    period=period_of(f.get("강좌기간",""),f.get("강좌시간",""))
    if not period or not f.get("도서관") or not f.get("강좌명"):return None
    status=get(r'<span\b[^>]*class="tblBtn[^"]*"[^>]*>([^<]+)</span>',html)
    return regional_record("ydp-libraries",key,f["도서관"],f["강좌명"],f.get("대상",""),period,YD+"lectureDetail.do?"+urlencode({"lectureIdx":key}),"영등포구",status=status)

def detailed_lists(now,provider):
    from collect_programs import read
    is_gw=provider=="gwanak-libraries"
    base=GW if is_gw else YD
    endpoint=base+("menu/10028/program/30006/lectureList.do" if is_gw else "menu/10020/program/30012/lectureList.do")
    jobs=[]
    for page in range(1,4):
        html=read(endpoint+"?"+urlencode({"currentPageNo":page}))
        more=ids(html)
        if not more and not jobs:raise ValueError("list missing")
        if not more or set(more).intersection(jobs):break
        jobs+=more
        time.sleep(0.2)
    events=[];fetched=0
    for key in jobs:
        try:
            src=read(base+("program/lectureDetail.do" if is_gw else "lectureDetail.do")+"?"+urlencode({"lectureIdx":key}))
            e=(gw_detail if is_gw else yd_detail)(src,key)
            fetched+=1
        except (OSError,ValueError):continue
        if e and e["end"]>now.isoformat():events.append(e)
        time.sleep(0.2)
    if jobs and fetched<len(jobs):raise ValueError("one or more detail requests failed; retaining last successful result")
    return events,sorted({e["place"] for e in events if not e["place"].startswith("unlinked-")}),Counter(),fetched

YONGSAN_BRANCHES=(
    ("dream","용산꿈나무도서관"),("small","용산구작은도서관"),("intro","용산구립도서관"),
    ("cheongpa","청파도서관"),("yongmaru","용마루어린이도서관"),
)
YONGSAN_LABELS={
    "꿈나무":"용산꿈나무도서관","청파":"청파도서관","용마루":"용마루어린이도서관",
    "청파영어":"청파어린이영어도서관","용암영어":"용암어린이영어도서관",
    "동빙고영어":"동빙고어린이영어도서관","이태원":"이태원작은도서관",
}

def yongsan_rows(html,branch,fallback,now):
    events,seen,unknown=[],set(),Counter()
    for card in re.split(r'<li class="program-list__item">',html)[1:]:
        card=card.split("</li>",1)[0]
        found=ids(card)
        f=table_fields(card,r"<dt>\s*(대상|수강기간|교육장소)\s*</dt>\s*<dd\b[^>]*>(.*?)</dd>")
        title=get(r'<strong class="program-list__title">(.*?)</strong>',card)
        period=period_of(f.get("수강기간",""))
        if not found or not period or not title:raise ValueError("Unrecognized Yongsan program card")
        key=found[0]
        seen.add(key)
        if period[1]<=now:continue
        status=get(r'class="program-state(?: [^"]*)?"[^>]*>(.*?)</[^>]+>',card)
        label=get(r'<span class="board-label[^"]*">(.*?)</span>',card)
        venue=YONGSAN_LABELS.get(label)
        if not venue:
            # Use the location when it is an exact library name, not a room or another venue.
            loc=f.get("교육장소","")
            venue=loc if re.fullmatch(r'[가-힣 ]+도서관',loc) else fallback
        url=YS+branch+"/program/lectureDetail.do?"+urlencode({"lectureIdx":key})
        event=regional_record("yongsan-libraries",key,venue,title,f.get("대상",""),period,url,"용산구",status=status)
        if event["place"].startswith("unlinked-"):unknown[venue]+=1
        events.append(event)
    return events,seen,unknown

def yongsan(now):
    from collect_programs import read
    events,seen,unmatched={},set(),Counter()
    for branch,venue in YONGSAN_BRANCHES:
        base=YS+branch+"/program/lectureList.do"
        branch_seen=set()
        for page in range(1,5):
            html=read(base+"?"+urlencode({"currentPageNo":page}))
            items,parsed,unknown=yongsan_rows(html,branch,venue,now)
            if not parsed:
                if page>1 or not re.search(r'등록된.{0,12}없습니다|데이터가 없습니다|검색 결과가 없습니다',html):raise ValueError("Yongsan list missing: "+branch)
                break
            if branch_seen.intersection(parsed):raise ValueError("Yongsan pagination repeated: "+branch)
            branch_seen.update(parsed)
            seen.update(parsed)
            for item in items:
                prior=events.get(item["id"])
                if prior is None or (prior["place"].startswith("unlinked-") and not item["place"].startswith("unlinked-")):
                    events[item["id"]]=item
            if not re.search(r'onclick="fnList\('+str(page+1)+r'\)" class="paging__link',html):break
            time.sleep(.15)
    if not seen:raise ValueError("Yongsan branch lists missing")
    unmatched.update(e["venue"] for e in events.values() if e["place"].startswith("unlinked-"))
    return list(events.values()),sorted({e["place"] for e in events.values() if not e["place"].startswith("unlinked-")}),unmatched,len(seen)


DJ_NEWS="https://lib.dongjak.go.kr/dj/board/"
DJ_SCOPE={"0001":"사당솔밭도서관","0002":"김영삼도서관","0003":"동작영어마루도서관","0004":"대방어린이도서관",
          "0005":"동작샘터도서관","0006":"약수도서관","0008":"다울작은도서관","0009":"국사봉숲속작은도서관",
          "0011":"까망돌도서관","0012":"신대방누리도서관","0013":"신대방햇살도서관"}
EVENT_NOTICE=re.compile(r"프로그램|행사|모집|그림책|전시|원화|책놀이|책 읽|독서|극장|이벤트|산타|체험|특강|워크숍|영화|공연|만들기")
NON_EVENT_NOTICE=re.compile(r"후기|휴관|성료|인력|채용|자원봉사자|서류합격|합격자")
def public_day(value):
    m=re.search(r"(?<!\d)(20\d{2})[-./]\s*(\d{1,2})[-./]\s*(\d{1,2})(?!\d)",str(value or ""))
    if m:
        try:return date(*map(int,m.groups())).isoformat()
        except ValueError:pass
    return ""

def dongjak_notice_rows(html,now):
    from collect_programs import DJ_PLACES
    notices=[];seen=set()
    cutoff=(now-timedelta(days=31)).date().isoformat()
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',html,re.S|re.I):
        anchor=re.search(r'<a\b[^>]*\bkeyValue="(\d+)"[^>]*>(.*?)</a>',tr,re.S|re.I)
        posted=public_day(get(r'<td\b[^>]*class="[^"]*\badddate\b[^"]*"[^>]*>(.*?)</td>',tr))
        if not anchor or not posted:continue
        key=anchor[1]
        seen.add(key)
        if posted<cutoff:continue
        title=txt(anchor[2])
        if not EVENT_NOTICE.search(title) or NON_EVENT_NOTICE.search(title):continue
        m=re.search(r'<span\b[^>]*class="ca m(\d{4})"',tr,re.I)
        code=m[1] if m else ""
        url=DJ_NEWS+"view.do?"+urlencode(dict(menu_idx=169,board_idx=key,manage_idx=312))
        notices.append(dict(title=title,venue=DJ_SCOPE.get(code,"동작구 통합도서관"),district="동작구",
                            place=("library-dongjak-ys" if code=="0002" else DJ_PLACES.get("phlib"+code,"")),published=posted,source=url))
    return notices,seen

def dongjak_notices(now):
    from collect_programs import read
    notices=[];seen=set()
    for page in range(1,5):
        html=read(DJ_NEWS+"index.do?"+urlencode(dict(menu_idx=169,manage_idx=312,viewPage=page)))
        listing,parsed=dongjak_notice_rows(html,now)
        if not parsed or seen.intersection(parsed):raise ValueError("Dongjak notice list missing or repeated")
        seen.update(parsed)
        notices.extend(listing)
        if len(parsed)<10:break
        time.sleep(.15)
    return [],sorted({n["place"] for n in notices if n["place"]}),Counter(),len(seen),notices


def blogs(now):
    from collect_programs import read,WEEK
    notices=[];checked=0
    for account,(name,district,pid) in BLOGS.items():
        try:
            tree=ET.fromstring(read("https://rss.blog.naver.com/"+account+".xml"));checked+=1
        except (OSError,ValueError,ET.ParseError):continue
        for entry in tree.findall("./channel/item")[:24]:
            title=txt(entry.findtext("title") or "")
            link=(entry.findtext("link") or "").split("?",1)[0]
            if not re.match(r"^https?://(?:m[.])?blog[.]naver[.]com/"+account+r"/\d+$",link):continue
            try:pub=parsedate_to_datetime(entry.findtext("pubDate") or "").astimezone(now.tzinfo)
            except (TypeError,ValueError):continue
            if not now-timedelta(days=23)<=pub<=now+timedelta(hours=2):continue
            if re.search("후기|성료|마무리|사후",title) or not re.search("프로그램|모집|원화|오도독|상시운영|책놀이|행사|컬러링|그림책|만들기",title):continue
            notices.append(dict(title=title,venue=name,district=district,place=pid,published=pub.date().isoformat(),source=link.replace("http://","https://",1)))
    if not checked:raise ValueError("Public blog feeds unavailable")
    rows=json.loads((WEEK/"regional-seed.json").read_text())
    events=[]
    for item in rows:
        period=period_of(item["date"],item.get("time",""))
        if not period or period[1]<=now:continue
        events.append(dict(regional_record("regional-verified",item["id"],item["venue"],item["title"],item.get("age",""),period,item["source"],item["district"],item.get("place",""),item.get("status","")),endUnspecified=bool(item.get("endUnspecified"))))
    return events,[],Counter(),checked,sorted(notices,key=lambda n:n["published"],reverse=True)

SEOCHO_BRANCHES=(
 ("MA","www","반포도서관"),("AH","forest","방배숲환경도서관"),("MC","seoi","서이도서관"),("MD","jamwon","잠원도서관"),
 ("MF","picturebook","그림책도서관"),("MG","naegok","내곡도서관"),("MH","yangjae","양재도서관"),("AF","seocho","서초청소년도서관"),
)
def seocho_notice_rows(rows,venue,base,now):
    notices=[]
    cutoff=(now-timedelta(days=31)).date().isoformat()
    for item in rows:
        title=txt(str(item.get("bbSubject") or ""))
        if not EVENT_NOTICE.search(title) or NON_EVENT_NOTICE.search(title):continue
        day=public_day(item.get("bbWdateFmt")) or public_day(item.get("bbWdate"))
        if not day or day<cutoff or day>now.date().isoformat():continue
        key=str(item.get("bbCode") or "")
        if not re.fullmatch(r"[a-zA-Z0-9]+",key):continue
        notices.append(dict(title=title,venue=venue,district="서초구",published=day,source=base+"/NoticeInfoDetail/"+key))
    return notices

def seocho(now):
    from collect_programs import read
    events=[];notices=[];seen=set();checked=0
    for code,sub,venue in SEOCHO_BRANCHES:
        base="https://"+sub+".seocholib.or.kr"
        try:
            data=json.loads(read(base+"/service/culturalLecture/list?"+urlencode(dict(libCode=code,pageIndex=1,pageSize=25,leLPart="",leLName="",leLGCode="",moneyYn=""))))
            listings=data.get("data",{}).get("data",[])
            if not isinstance(listings,list):raise ValueError("Seocho lecture response malformed")
            checked+=1
            for e in listings:
                key,g=e.get("leCode"),e.get("leLGCode")
                if not (key and g and e.get("leLName")) or (code,key) in seen:continue
                seen.add((code,key))
                period=period_of(str(e.get("leOpenSDateFmt") or "")+" ~ "+str(e.get("leOpenEDateFmt") or ""),str(e.get("leBeginTime") or "")+" ~ "+str(e.get("leEndTime") or ""))
                if not period or period[1]<=now:continue
                if not re.fullmatch(r"[a-zA-Z0-9]+",str(key)) or not re.fullmatch(r"[a-zA-Z0-9]+",str(g)):continue
                events.append(regional_record("seocho-libraries",str(code)+"-"+str(key),venue,e["leLName"],e.get("leTarget") or "",period,base+f"/Cultural/CulturalDetail/{key}/{g}","서초구",status=e.get("lectureStatusName") or ""))
        except (OSError,ValueError,AttributeError):pass
        try:
            d=json.loads(read(base+"/service/openBoard/notice/list?"+urlencode(dict(libCode=code,pageIndex=1,pageSize=30))))
            notices.extend(seocho_notice_rows(d.get("data",{}).get("boardData",{}).get("data",[]),venue,base,now))
        except (OSError,ValueError,AttributeError):pass
        time.sleep(.2)
    if not checked:raise ValueError("Seocho lists unavailable")
    return events,sorted({e["place"] for e in events if not e["place"].startswith("unlinked-")}),Counter(),len(seen),notices

def providers():
    return [
      ("gwanak-libraries",lambda at:detailed_lists(at,"gwanak-libraries")),
      ("ydp-libraries",lambda at:detailed_lists(at,"ydp-libraries")),
      ("yongsan-libraries",yongsan),
      ("regional-verified",blogs),
      ("dongjak-notices",dongjak_notices),
      ("seocho-libraries",seocho),
    ]
