"""Accumulate public Dongjak new-arrival candidates; holdings are checked on demand."""
from concurrent.futures import ThreadPoolExecutor, wait
from datetime import datetime, timedelta, timezone
from html import unescape
import logging
import re
import unicodedata
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

BASE = "https://lib.dongjak.go.kr/dj/intro/search/"
BRANCHES = {
    "english-maru": ("MC", "동작영어마루도서관"),
    "kys": ("MK", "김영삼도서관"),
    "kkamangdol": ("ML", "까망돌도서관"),
}
TIMEOUT = 8
MAX_BYTES = 900_000
SEOUL = timezone(timedelta(hours=9))
LOG = logging.getLogger(__name__)
ROW = re.compile(r'<div\s+class=["\']row["\']\s*>', re.I)
ANCHOR = re.compile(r'(<a\b[^>]*>)(.*?)</a\s*>', re.I | re.S)
ISBN = re.compile(r"(?<!\d)(97[89]\d{10})(?!\d)")


def _plain(html):
    return " ".join(unescape(re.sub(r"<[^>]*>", " ", html)).split())


def _attr(tag, key):
    m = re.search(r"\s" + re.escape(key) + r"""\s*=\s*(?:"([^"]*)"|'([^']*)')""", tag, re.I)
    return unescape((m[1] if m[1] is not None else m[2]) or "") if m else ""


def _key(title):
    return "".join(c for c in unicodedata.normalize("NFKC", title).casefold() if c.isalnum())


def _isbn_parts(raw):
    matches = [m for m in ISBN.finditer(raw)
               if sum(int(n) * (3 if i % 2 else 1) for i, n in enumerate(m[1])) % 10 == 0]
    for m in matches:
        if not re.match(r"\s*[(（]?\s*세트", raw[m.end():]):
            return m[1]
    return ""


def new_arrivals_url(code, page=1):
    return BASE + "newBook/index.do?" + urlencode({
        "menu_idx": "16", "libraryCodes": code, "rowCount": 50, "viewPage": page,
    })


def _reason(slug, title, room, callmark):
    if slug == "english-maru":
        if re.search(r"[가-힣]", title) or not re.search(r"[A-Za-z]", title):
            return ""
        if "유아원서" in room and re.match(r"(?:BW|PW)\b", callmark):
            if callmark.startswith("BW "):
                return "동작영어마루 1층 유아 원서 신착 보드북이에요. 짧게 나눠 읽을 원서를 고를 때 살펴보세요."
            return "동작영어마루 1층 유아 원서 신착 그림책이에요. 익숙한 원서 대신 새 그림책을 함께 골라볼 때 좋아요."
        return ""
    if "유아자료실" in room or "유아존" in room or re.match(r"유\s", callmark):
        return "이 도서관 유아 자료실에 새로 들어온 책이에요. 아이와 함께 볼 그림책 후보로 살펴보세요."
    return ""


def parse_new_arrivals(markup, slug, added_at):
    """Raise if the public search response shape is not recognizable."""
    code, branch_name = BRANCHES[slug]
    if not re.search(r'class=["\']bbs-result["\'][^>]*>\s*검색결과\s*총', markup):
        raise ValueError("missing new-arrivals result marker")
    books, seen, branch_rows = [], set(), 0
    rows = ROW.split(markup)[1:]
    for row in rows:
        hit = next(((tag, body) for tag, body in ANCHOR.findall(row)
                    if {"name", "goDetail"} <= set(_attr(tag, "class").split())), None)
        if not hit:
            continue
        tag, body = hit
        branch = re.search(r"<p[^>]*>\s*소장도서관\s*:\s*(.*?)</p>", row, re.S)
        if _attr(tag, "manageCode") != code or not branch or _plain(branch[1]) != branch_name:
            continue
        branch_rows += 1
        title = _plain(body)
        room = re.search(r"<span[^>]*>\s*<b[^>]*>(.*?)</b>\s*\[([^\]]*)\]", row, re.S)
        if not room or not title or len(title) > 140:
            continue
        reason = _reason(slug, title, _plain(room[1]), _plain(room[2]))
        if not reason:
            continue
        key = _key(title)
        if not key or key in seen:
            continue
        seen.add(key)
        book = {"title": title, "reason": reason, "addedAt": added_at, "label": "도서관 유아 신착"}
        book["audience"] = "아기 보드북" if slug == "english-maru" and _plain(room[2]).startswith("BW ") else "유아 그림책"
        query = re.split(r"\s*[:：=＝]\s*", title, maxsplit=1)[0]
        if query and query != title:
            book["query"] = query
        author = re.search(r"<p[^>]*>\s*저자\s*:\s*(.*?)</p>", row, re.S)
        if author:
            book["author"] = _plain(author[1])[:120]
        raw_isbn = _attr(tag, "isbn")
        if isbn := _isbn_parts(raw_isbn):
            book["isbn"] = isbn
        reg = _attr(tag, "regNo")
        if re.fullmatch(r"[A-Z0-9]{4,30}", reg) and re.fullmatch(r"[0-9 ()（）세트·,;:.\-]{0,96}", raw_isbn):
            book["source"] = BASE + "detail.do?" + urlencode({
                "regNo": reg, "isbn": raw_isbn, "menu_idx": "16", "manageCode": code, "booktype": "BOOK",
            })
        else:
            book["source"] = new_arrivals_url(code)
        books.append(book)
    if rows and not branch_rows:
        raise ValueError("new-arrivals branch mismatch")
    return books


def _fetch_branch(slug, added_at):
    request = Request(new_arrivals_url(BRANCHES[slug][0]),
                      headers={"Accept": "text/html", "User-Agent": "DongneBooks/1.0"})
    with urlopen(request, timeout=TIMEOUT) as response:
        final = urlsplit(response.url)
        if final.scheme != "https" or final.hostname != "lib.dongjak.go.kr":
            raise ValueError("new-arrivals redirect")
        content = response.read(MAX_BYTES + 1)
        if len(content) > MAX_BYTES:
            raise ValueError("new-arrivals size limit")
    return parse_new_arrivals(content.decode("utf-8"), slug, added_at)


def update_book_discoveries(previous):
    """Return a new append-only candidate snapshot, preserving all partial failures."""
    previous = previous if isinstance(previous, dict) else {}
    old_libs = previous.get("byLibrary")
    old_libs = old_libs if isinstance(old_libs, dict) else {}
    out = {"version": 1, "byLibrary": {}, "sourceStatus": {}}
    now = datetime.now(SEOUL)
    added_at = now.date().isoformat()
    checked_at = now.isoformat(timespec="seconds")
    executor = ThreadPoolExecutor(max_workers=len(BRANCHES))
    futures = {slug: executor.submit(_fetch_branch, slug, added_at) for slug in BRANCHES}
    try:
        wait(futures.values(), timeout=15)
        for slug, future in futures.items():
            past = old_libs.get(slug, [])
            past = past if isinstance(past, list) else []
            try:
                latest = future.result(timeout=0)
            except Exception as exc:
                LOG.warning("recommendations source %s unavailable (%s)", slug, type(exc).__name__)
                out["byLibrary"][slug] = past
                out["sourceStatus"][slug] = {"state": "unavailable", "checkedAt": checked_at,
                                             "new": 0, "total": len(past)}
                continue
            seen = {_key(b["title"]) for b in past if isinstance(b, dict) and isinstance(b.get("title"), str)}
            new = [b for b in latest if _key(b["title"]) not in seen]
            out["byLibrary"][slug] = past + new
            out["sourceStatus"][slug] = {"state": "ok", "checkedAt": checked_at, "new": len(new),
                                         "total": len(past) + len(new)}
    finally:
        executor.shutdown(wait=False, cancel_futures=True)
    return out
