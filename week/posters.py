"""Classify published cafe details and posters without republishing raw images or OCR."""
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
import json
import os
import re
import shutil
import subprocess
import tempfile
from time import monotonic
import unicodedata

HOST="umppa.seoul.go.kr"
SELECTORS={"kids-notices":"list_view_con","seoul-kids":"pg_view_info2"}
PAGE=re.compile(r"/icare/user/(?:bbs/BD_selectBbs|kidsCafeProgrm/BD_selectKidsCafeProgrm)\.do")
ASSET=re.compile(r"/icare/webcontent/ckeditor/(?:[0-9]+/){3}[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp)",re.I)
RULES={
 "영어":r"원어민|파닉스|영어\s*(?:수업|활동|신체|놀이|프로그램|특강|동화|독서|그림책|공연|뮤지컬|교실|로\s*(?:진행|놀|읽|배우))|\b(?:hello english|english (?:class|storytime|story time|play|camp)|phonics)\b",
 "그림책·독서":r"그림책|독서|책\s*읽|책놀이|낭독|동화\s*(?:읽|구연)",
 "미술·만들기":r"만들기|미술(?:\s*놀이|활동|수업|프로그램)?|색칠|그리기|공예|클레이|드로잉",
 "공연·영화":r"인형극|연극\s*공연|뮤지컬|영화\s*상영|마술\s*(?:쇼|공연)|버블쇼|음악회|콘서트",
 "신체놀이":r"유리드믹스|트니트니|신체\s*(?:놀이|활동)|체육\s*(?:프로그램|수업|놀이)|트램펄린|댄스",
 "과학·체험":r"과학\s*(?:실험|놀이|체험)|오감|감각\s*놀이|로봇\s*(?:만들기|코딩)|코딩|생태\s*(?:체험|관찰)",
 "전시":r"특별전시|기획전시|작품\s*전시|전시회",
}
KEYWORDS={
 "크리스마스":r"크리스마스|\bchristmas\b",
 "카드 만들기":r"(?:크리스마스\s*)?카드\s*만들기|크리스마스\s*카드",
 "겨울 가방":r"겨울\s*(?:백|가방)",
 "케이크":r"케이크",
 "산타":r"산타|\bsanta\b",
 "원어민":r"원어민",
 "로봇":r"로봇|\brobots?\b",
 "공룡":r"공룡",
 "음악놀이":r"음악\s*놀이|유리드믹스",
}
# Only accept official content URLs. Normalize the portal's legacy :8444 image
# references to the equivalent HTTPS path on its normal public origin.
def safe_url(value,pattern):
    try:
        u=urlsplit(value)
        if (u.scheme=="https" and u.hostname==HOST and u.port in (None,443,8444)
                and not u.username and not u.password and pattern.fullmatch(u.path)):
            return "https://"+HOST+u.path+("?" + u.query if u.query and pattern is PAGE else "")
    except ValueError:
        pass
    return None

class Scoped(HTMLParser):
    def __init__(self,target,base):
        super().__init__(convert_charrefs=True)
        self.target,self.base=target,base
        self.stack,self.lines,self.assets=[],[],[]
        self.completed=False

    def handle_starttag(self,tag,attrs):
        if self.completed:
            return
        a=dict(attrs)
        if not self.stack:
            if self.target in (a.get("class") or "").split():
                self.stack=[tag]
            return
        if tag=="img":
            new=safe_url(urljoin(self.base,a.get("data-src") or a.get("src") or ""),ASSET)
            if new and new not in self.assets:
                self.assets.append(new)
            if new and a.get("alt"):
                self.lines.append(a["alt"])
        elif tag not in {"br","wbr","area","hr","input","source","link","meta","embed","col","param"}:
            self.stack.append(tag)

    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in {"img","br","wbr","area","hr","input","source","link","meta","embed","col","param"}:
            self.handle_endtag(tag)

    def handle_endtag(self,tag):
        if not self.stack or tag not in self.stack:
            return
        i=len(self.stack)-1-self.stack[::-1].index(tag)
        del self.stack[i:]
        if not self.stack:
            self.completed=True

    def handle_data(self,data):
        if self.stack and not set(self.stack)&{"script","style","noscript"} and data.strip():
            self.lines.append(data.strip())

def parse_detail(html,provider,url):
    parser=Scoped(SELECTORS[provider],url)
    parser.feed(html)
    return ("\n".join(parser.lines),parser.assets) if parser.completed else None

def classify(raw):
    # Deliberately don't use place names/boilerplate, bare "영어", contact,
    # prices, guessed dates or raw OCR as search metadata.
    text=unicodedata.normalize("NFKC",raw)
    text=re.sub(r"영어\s*(?:마루(?:도서관)?|도서관|자료실|키즈카페)","",text)
    text=" ".join(text.split())
    topics=[tag for tag,pattern in RULES.items() if re.search(pattern,text,re.I)]
    keys=[key for key,pattern in KEYWORDS.items() if re.search(pattern,text,re.I)]
    if "카드 만들기" in keys and "미술·만들기" not in topics:
        topics.append("미술·만들기")
    return topics,keys

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def fetch(url,limit,kind):
    r=Request(url,headers={"User-Agent":"Mozilla/5.0","Accept":kind})
    with build_opener(NoRedirect).open(r,timeout=5) as f:
        if kind=="image/*" and f.headers.get_content_type() not in {"image/jpeg","image/png","image/webp","application/octet-stream"}:
            raise ValueError("Not a supported image")
        payload=f.read(limit+1)
    if len(payload)>limit:
        raise ValueError("Public source exceeded size limit")
    return payload

def read_image(url,command,remaining):
    raw=fetch(url,8_000_000,"image/*")
    if not (raw[:3]==b"\xff\xd8\xff" or raw[:8]==b"\x89PNG\r\n\x1a\n" or raw.startswith(b"RIFF") and raw[8:12]==b"WEBP"):
        raise ValueError("Image signature invalid")
    with tempfile.TemporaryDirectory(prefix="week-poster-") as d:
        image=Path(d)/Path(urlsplit(url).path).name
        image.write_bytes(raw)
        args=[command,str(image)] if os.environ.get("WEEK_OCR_HELPER") else [command,str(image),"stdout","-l","kor+eng","--psm","11"]
        p=subprocess.run(args,env=dict(os.environ,OMP_THREAD_LIMIT="1"),capture_output=True,text=True,timeout=max(1,min(35 if os.environ.get("WEEK_OCR_HELPER") else 14,remaining)),check=True)
        return p.stdout[:16000]

def current_entries(snapshot):
    for row in snapshot.get("events",[]):
        if row.get("provider") in SELECTORS:
            yield row["provider"],row
    for row in snapshot.get("sources",{}).get("kids-notices",{}).get("notices",[]):
        yield "kids-notices",row

CACHE_FIELDS=("detailTags","detailKeywords","detailChecked","detailAttempted","detailBasis")
def carry_cached(target,*sources):
    old={}
    for source in sources:
        for provider,row in current_entries(source):
            key=provider,safe_url(row["source"],PAGE)
            if not key[1]:
                continue
            chosen=old.get(key,{})
            # A checked empty result is still a successful recheck; don't
            # restore tags removed by a newer official page.
            if row.get("detailChecked","")>chosen.get("detailChecked","") or not chosen and any(k in row for k in CACHE_FIELDS):
                old[key]=row
            elif row.get("detailAttempted","")>chosen.get("detailAttempted",""):
                old[key]={**chosen,"detailAttempted":row["detailAttempted"]}
    for provider,row in current_entries(target):
        key=provider,safe_url(row["source"],PAGE)
        src=old.get(key,{})
        if src.get("detailChecked","")>=row.get("detailChecked",""):
            row.update({field:src[field] for field in CACHE_FIELDS if field in src})

def prepare_engine():
    helper=os.environ.get("WEEK_OCR_HELPER")
    if helper:
        return helper
    def ready():
        path=shutil.which("tesseract")
        if not path:
            return None
        try:
            languages=subprocess.run([path,"--list-langs"],capture_output=True,text=True,timeout=5,check=True).stdout.splitlines()
            return path if {"kor","eng"}<=set(languages) else None
        except (OSError,subprocess.SubprocessError):
            return None
    path=ready()
    # The existing public feed already runs on an ephemeral GitHub-hosted Ubuntu
    # machine. Install its OCR dependency only there, from apt's signed packages.
    # Never install anything on a developer's computer or block base listings.
    if not path and os.environ.get("GITHUB_ACTIONS")=="true" and os.environ.get("RUNNER_OS")=="Linux":
        apt=["sudo","-n","apt-get"]
        install=apt+["install","-y","-qq","--no-install-recommends","tesseract-ocr","tesseract-ocr-kor","tesseract-ocr-eng"]
        def run(args,timeout):
            try:
                return subprocess.run(args,capture_output=True,timeout=timeout,check=False).returncode==0
            except (OSError,subprocess.SubprocessError):
                return False
        if not run(install,28):
            if run(apt+["update","-qq"],30):
                run(install,28)
        path=ready()
        print("Poster OCR dependency:","ready" if path else "not available")
    return path

def enrich(snapshot,previous,now,max_pages=64,seconds=75,engine=None):
    helper=engine if engine is not None else prepare_engine()
    carry_cached(snapshot,previous)
    groups={}
    for provider,row in current_entries(snapshot):
        url=safe_url(row["source"],PAGE)
        if url:
            groups.setdefault((provider,url),[]).append(row)
    if not helper:
        print("Posters: tesseract unavailable; previous metadata retained")
        return
    cutoff=(now-timedelta(days=5)).isoformat()
    retry=(now-timedelta(hours=15)).isoformat()
    todo=[(k,rows) for k,rows in groups.items() if rows[0].get("detailChecked","")<cutoff and rows[0].get("detailAttempted","")<retry]
    # Mix public board posts and dated reservation listings so one cannot
    # starve the other. Prioritize not yet checked, then old cached details.
    for_board=[]; for_program=[]
    for job in sorted(todo,key=lambda pair:(pair[1][0].get("detailChecked",""),not pair[1][0].get("district"),-(int(re.sub(r"[^0-9]","",pair[0][1].split("=")[-1]) or "0")))):
        (for_board if job[0][0]=="kids-notices" else for_program).append(job)
    scheduled=[]
    while (for_board or for_program) and len(scheduled)<max_pages:
        for bucket in (for_board, for_program):
            if bucket and len(scheduled)<max_pages:
                scheduled.append(bucket.pop(0))
    deadline=monotonic()+seconds

    def analyze(job):
        (provider,url),rows=job
        if monotonic()>=deadline:
            return "deferred",len(rows)
        stamp=now.isoformat(timespec="seconds")
        def attempt():
            for row in rows: row["detailAttempted"]=stamp
        try:
            html=fetch(url,1_500_000,"text/html").decode("utf-8","replace")
            parsed=parse_detail(html,provider,url)
            if not parsed:
                attempt()
                return "no-detail",len(rows)
            body,assets=parsed
            text_parts=[body[:14000]]
            image_tags=set()
            incomplete=False
            for asset in assets[:4]:
                remaining=deadline-monotonic()
                if remaining<1:
                    return "deferred",len(rows)
                try:
                    ocr=read_image(asset,helper,remaining)
                except (OSError,ValueError,subprocess.SubprocessError):
                    incomplete=True
                    continue
                text_parts.append(ocr)
                image_tags.update(classify(ocr)[0])
            tags,words=classify("\n".join(text_parts))
            for row in rows:
                if incomplete:
                    tags=list(dict.fromkeys(row.get("detailTags",[])+tags))
                    words=list(dict.fromkeys(row.get("detailKeywords",[])+words))
                row.update(detailTags=tags,detailKeywords=words,
                           detailBasis="poster" if image_tags or incomplete and row.get("detailBasis")=="poster" else "body" if tags else "")
                if incomplete:
                    row["detailAttempted"]=stamp
                else:
                    row.pop("detailAttempted",None)
                    row["detailChecked"]=stamp
            return ("partial" if incomplete else "poster" if image_tags else "body" if tags else "scanned"),len(rows)
        except (OSError,ValueError,subprocess.SubprocessError):
            attempt()
            return "failed",len(rows)

    from collections import Counter
    with ThreadPoolExecutor(max_workers=4) as pool:
        outcomes=Counter()
        for state,_ in pool.map(analyze,scheduled):
            outcomes[state]+=1
    print(f"Posters: {dict(outcomes)}; {len(todo)} due, {len(groups)} public pages")

if __name__=="__main__":
    import sys
    from datetime import datetime
    from collect_programs import SEOUL
    path=Path(sys.argv[1])
    data=json.loads(path.read_text())
    enrich(data,data,datetime.now(SEOUL),max_pages=int(sys.argv[2]) if len(sys.argv)>2 else 16)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
