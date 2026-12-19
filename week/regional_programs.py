"""Official program tables and public blog feeds for five neighborhoods."""
from collections import Counter
from datetime import timedelta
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
    if jobs and fetched<len(jobs)//2:raise ValueError("detail requests failed")
    return events,sorted({e["place"] for e in events if not e["place"].startswith("unlinked-")}),Counter(),fetched

def yongsan(now):
    from collect_programs import read
    events,seen=[],set()
    for branch,venue in (("intro","용산구립도서관"),("cheongpa","청파도서관"),("yongmaru","용마루어린이도서관"),("yongam","용암어린이영어도서관")):
        base=YS+branch+"/program/"
        try:html=read(base+"lectureList.do")
        except (OSError,ValueError):continue
        for card in re.split(r'<li class="program-list__item">',html)[1:]:
            card=card.split("</li>",1)[0]
            found=ids(card)
            f=table_fields(card,r"<dt>\s*(대상|수강기간|교육장소)\s*</dt>\s*<dd\b[^>]*>(.*?)</dd>")
            title=get(r'<strong class="program-list__title">(.*?)</strong>',card)
            period=period_of(f.get("수강기간",""))
            if not found or not period or not title:continue
            seen.add(found[0])
            if period[1]<=now:continue
            status=get(r'class="program-state(?: [^"]*)?"[^>]*>(.*?)</[^>]+>',card)
            events.append(regional_record("yongsan-libraries",found[0],venue,title,f.get("대상",""),period,base+"lectureDetail.do?lectureIdx="+found[0],"용산구",status=status))
    if not seen:raise ValueError("Yongsan branch list missing")
    events=list({e["id"]:e for e in events}.values())
    return events,sorted({e["place"] for e in events if not e["place"].startswith("unlinked-")}),Counter(),len(seen)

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
def seocho(now):
    from collect_programs import read
    events=[];notices=[];seen=set();checked=0
    for code,sub,venue in SEOCHO_BRANCHES:
        base="https://"+sub+".seocholib.or.kr"
        try:
            data=json.loads(read(base+"/service/culturalLecture/list?"+urlencode(dict(libCode=code,pageIndex=1,pageSize=25,leLPart="",leLName="",leLGCode="",moneyYn=""))))
            listings=data.get("data",{}).get("data",[])
            if not isinstance(listings,list):continue
            checked+=1
            for e in listings:
                key,g=e.get("leCode"),e.get("leLGCode")
                if not (key and g and e.get("leLName")) or (code,key) in seen:continue
                seen.add((code,key))
                period=period_of(str(e.get("leOpenSDateFmt") or "")+" ~ "+str(e.get("leOpenEDateFmt") or ""),str(e.get("leBeginTime") or "")+" ~ "+str(e.get("leEndTime") or ""))
                if not period or period[1]<=now:continue
                if not re.fullmatch(r"[a-zA-Z0-9]+",str(key)) or not re.fullmatch(r"[a-zA-Z0-9]+",str(g)):continue
                events.append(regional_record("seocho-libraries",str(code)+"-"+str(key),venue,e["leLName"],e.get("leTarget") or "",period,base+f"/Cultural/CulturalDetail/{key}/{g}","서초구",status=e.get("lectureStatusName") or ""))
        except (OSError,ValueError,AttributeError):continue
        try:
            d=json.loads(read(base+"/service/openBoard/notice/list?"+urlencode(dict(libCode=code,pageIndex=1,pageSize=15))))
            for e in d.get("data",{}).get("boardData",{}).get("data",[]):
                title=txt(str(e.get("bbSubject") or ""))
                if not re.search("프로그램|행사|모집|그림책|전시|원화|책놀이",title) or re.search("후기|휴관|성료|인력|채용",title):continue
                day=re.search(r"20\d{2}[-./]\s*\d{2}[-./]\s*\d{2}",str(e.get("bbWdateFmt") or ""))
                if not day or re.sub(r"\s+","",day[0]).replace(".","-").replace("/","-")<(now-timedelta(days=23)).date().isoformat():continue
                key=str(e.get("bbCode") or "")
                if not re.fullmatch(r"[a-zA-Z0-9]+",key):continue
                notices.append(dict(title=title,venue=venue,district="서초구",published=re.sub(r"\s+","",day[0]).replace(".","-").replace("/","-"),source=base+"/NoticeInfoDetail/"+key))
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
      ("seocho-libraries",seocho),
    ]
