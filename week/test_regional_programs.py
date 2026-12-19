import unittest
from datetime import datetime
from unittest.mock import patch

from collect_programs import SEOUL
from regional_programs import (
    dongjak_notice_rows, dongjak_notices, public_day, seocho_notice_rows, yongsan, yongsan_rows,
)


NOW = datetime(2026, 12, 19, 13, tzinfo=SEOUL)


def yongsan_card(key, label, title, location="프로그램실"):
    return f'''<ul class="program-list program-list--stack">
      <li class="program-list__item"><span class="board-label board-label--small">{label}</span>
      <a onclick="fnDetail('{key}'); return false;">
      <strong class="program-list__title">{title}</strong></a>
      <dl><dt>대상</dt><dd>초등학생</dd><dt>교육장소</dt><dd>{location}</dd>
      <dt>수강기간</dt><dd>2027.01.05(화) ~ 2027.01.08(금) | 14:00~15:00</dd></dl>
      <span class="program-state program-state--closed">마감</span></li></ul>'''


def dj_notice(key, code, title, published="2026.12.01"):
    return f'''<tr><td><span class="ca m{code}">도서관</span></td>
      <td><a href="" keyValue="{key}" keyValue2="/ignored"><span>{title}</span></a></td>
      <td class="t6 num adddate">{published}</td></tr>'''


class RegionalProgramTests(unittest.TestCase):
    def test_yongsan_uses_known_branch_and_valid_dream_map_place(self):
        a,seen,_=yongsan_rows(yongsan_card("16742","꿈나무","겨울아, 읽자!","어울림실"),"intro","용산구립도서관",NOW)
        self.assertEqual(seen,{"16742"})
        self.assertEqual(a[0]["place"],"library-yongsan-dreamtree-lib")
        self.assertEqual(a[0]["start"],"2027-01-05T14:00:00+09:00")
        self.assertEqual(a[0]["status"],"마감")
        b,_,unlinked=yongsan_rows(yongsan_card("52818","동빙고영어","영어그림책 낭독"),"small","용산구작은도서관",NOW)
        self.assertEqual(b[0]["venue"],"동빙고어린이영어도서관")
        self.assertEqual(unlinked[b[0]["venue"]],1)

    def test_yongsan_pagination_keeps_deduplicated_branch_entry(self):
        def fake_read(url):
            if "/dream/" in url:
                return yongsan_card("16742","꿈나무","겨울아, 읽자!")
            if "/intro/" in url and "currentPageNo=1" in url:
                return yongsan_card("16742","꿈나무","겨울아, 읽자!")+'<button onclick="fnList(2)" class="paging__link">2</button>'
            return yongsan_card("52818","동빙고영어","영어그림책 낭독")
        with patch("collect_programs.read", side_effect=fake_read) as read:
            a,places,_,n=yongsan(NOW)
        self.assertEqual(n,2)
        self.assertEqual(len(a),2)
        self.assertIn("library-yongsan-dreamtree-lib",places)
        self.assertIn("/dream/",next(e for e in a if e["id"]=="yongsan-libraries-16742")["source"])
        self.assertTrue(any("/intro/" in call.args[0] and "currentPageNo=2" in call.args[0] for call in read.call_args_list))

    def test_yongsan_failure_does_not_report_a_partial_snapshot(self):
        def fake_read(url):
            if "/small/" in url:raise OSError("unavailable")
            return yongsan_card("16742","꿈나무","겨울아, 읽자!")
        with patch("collect_programs.read", side_effect=fake_read):
            with self.assertRaises(OSError):yongsan(NOW)

    def test_seocho_uses_actual_publication_date_and_visible_notice_url(self):
        rows=[
            {"bbCode":"26808","bbWdateFmt":None,"bbWdate":"2026.11.29","bbSubject":"영어책 읽어주세요 프로그램"},
            {"bbCode":"1","bbWdate":"2026.12.04","bbSubject":"사서직 채용 모집"},
            {"bbCode":"2","bbWdate":"2026.11.01","bbSubject":"그림책 주말극장"},
        ]
        result=seocho_notice_rows(rows,"양재도서관","https://yangjae.seocholib.or.kr",NOW)
        self.assertEqual(len(result),1)
        self.assertEqual(result[0]["published"],"2026-11-29")
        self.assertEqual(result[0]["source"],"https://yangjae.seocholib.or.kr/NoticeInfoDetail/26808")
        self.assertEqual(public_day("2026. 2. 30"),"")

    def test_dongjak_events_board_keeps_notice_without_inventing_dates(self):
        rows=dj_notice("1472769","0002","어린이 산타를 찾습니다")+dj_notice("3","0012","사서직 채용 모집")
        notices,checked=dongjak_notice_rows(rows,NOW)
        self.assertEqual(checked,{"1472769","3"})
        self.assertEqual(len(notices),1)
        self.assertEqual(notices[0]["place"],"library-dongjak-ys")
        self.assertEqual(notices[0]["published"],"2026-12-01")
        self.assertEqual(notices[0]["source"],"https://lib.dongjak.go.kr/dj/board/view.do?menu_idx=169&board_idx=1472769&manage_idx=312")
        self.assertNotIn("start",notices[0])
        with patch("collect_programs.read", return_value=rows):
            self.assertEqual(dongjak_notices(NOW)[0],[])
