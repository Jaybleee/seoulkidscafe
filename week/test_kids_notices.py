from datetime import datetime
from unittest import TestCase
from collect_programs import SEOUL
from kids_notices import event_rows, from_title_date, matched_place, parse_board, url_for

class KidsNoticesTests(TestCase):
    def test_only_announcement_rows_from_requested_district(self):
        row = '<strong class="cate">서울형 키즈카페 {} 샘플점</strong><a href="javascript:opView(\'20261219111213388\');" class="ellipsis">{}</a>'
        entries=list(parse_board(row.format("동작구","1월 프로그램 안내")+row.format("용산구","1월 프로그램 안내")+row.format("동작구","프로그램 후기"),"동작구"))
        self.assertEqual(len(entries),1)
        self.assertEqual(entries[0]["posted"],"2026-12-19")
        self.assertEqual(entries[0]["source"],url_for("20261219111213388"))

    def test_conservative_date_extraction_and_year_rollover(self):
        n={"title":"[지점명] 원어민 영어 프로그램 안내 (1/10, 1/17)","posted":"2026-12-18"}
        html='<h3 class="gallery_title">공지</h3><p>시 간 : 11:30~12:30 이용 연령/인원 : 20-26년</p>이전글'
        self.assertEqual(from_title_date(n,html),("원어민 영어 프로그램","2020년생~2026년생",[("2027-01-10","11:30","12:30"),("2027-01-17","11:30","12:30")]))
        self.assertIsNone(from_title_date({**n,"title":"1월 프로그램 안내"},html))
        self.assertIsNone(from_title_date(n,html.replace("11:30~12:30","시간은 포스터 참고")))

    def test_safe_exact_place_mapping(self):
        dataset=[{"name":"서울형 키즈카페 동작구 상도4동 1호점(동작키즈카페)","district":"동작구","id":"sample"}]
        self.assertEqual(matched_place("서울형 키즈카페 동작구 상도4동1호점","동작구",dataset),"kids-sample")
        self.assertIsNone(matched_place("서울형 키즈카페 동작구 상도4동1호점","용산구",dataset))
        rows=list(event_rows("123","kids-sample","샘플점","제목","보호자 동반",[("2026-12-20","10:00","11:00","다른 제목","2023년생")],datetime(2026,12,19,tzinfo=SEOUL)))
        self.assertEqual(rows[0]["audience"],"2023년생 · 보호자 동반")
        self.assertEqual(rows[0]["provider"],"kids-notices")

    def test_scans_past_second_page_to_lookback_and_does_not_hide_failures(self):
        from unittest.mock import patch
        from urllib.parse import parse_qs, urlsplit
        from kids_notices import scan_district
        now=datetime(2026,12,19,tzinfo=SEOUL)
        def row(sid):
            return f'<strong class="cate">서울형 키즈카페 동작구 샘플점</strong><a href="javascript:opView(\'{sid}\');" class="ellipsis">12월 프로그램 안내</a>'
        def board(url):
            p=int(parse_qs(urlsplit(url).query)["q_currPage"][0])
            date={1:"20261218",2:"20261210",3:"20261203",4:"20261101"}[p]
            return "".join(row(date+str(i).zfill(9)) for i in range(10))
        with patch("kids_notices.time.sleep"):
            outcome=scan_district(board,"동작구",now)
            self.assertEqual(len(outcome),30)
            self.assertIn("20261203000000000",outcome)
            with self.assertRaises(ValueError):
                scan_district(lambda _:board("https://example.test?q_currPage=1"),"동작구",now)
