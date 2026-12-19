from datetime import datetime
from unittest import TestCase
from collect_programs import SEOUL, dates, dj_rows, kids_rows, name_key

NOW=datetime(2026,12,19,tzinfo=SEOUL)

class CollectTests(TestCase):
    def test_only_program_rows_and_exact_location(self):
        raw="""<table><tr><td>1</td><td><span class="cate">서울형 키즈카페 가점(별명)</span>
        <span class="pg_lable02">3세</span><a onclick="fnDetail('12');">책 읽기</a></td>
        <td>2026-12-26 (토)<br>13:30 ~ 14:00</td><td>신청기간</td><td>0/10</td><td>신청</td></tr></table>"""
        data,seen,unknown=kids_rows(raw,{name_key("서울형 키즈카페 가점"):"kids-a"},NOW)
        self.assertEqual(seen,{"12"})
        self.assertEqual(data[0]["place"],"kids-a")
        self.assertEqual(data[0]["start"],"2026-12-26T13:30:00+09:00")
        self.assertFalse(unknown)
        unlinked,_,unknown=kids_rows(raw,{},NOW)
        self.assertTrue(unlinked[0]["place"].startswith("unlinked-kids-"))
        self.assertEqual(sum(unknown.values()),1)

    def test_no_times_and_ranges(self):
        start,end,all_day=dates("2026-12-23 ~ 2026-12-31")
        self.assertTrue(all_day)
        self.assertEqual(start.day,23)
        self.assertEqual(end.day,31)
        self.assertIsNone(dates("게시물 확인"))

    def test_library_stable_id_and_link(self):
        raw="""<table><tr><td><span class="codeName phlib0003">동작영어마루</span></td><td>행사</td>
        <td><a class="detail-btn" keyValue1="12" keyValue2="0" keyValue3="456">마루네 주말극장</a>
        <dd class="con">대상 : 전연령</dd></td><td>5</td><td>1</td><td>2026-12-26 ~ 2026-12-26 14:00 ~ 15:30</td><td>마감</td></tr></table>"""
        data,seen,unknown=dj_rows(raw,NOW)
        self.assertEqual(seen,{"456"})
        self.assertEqual(data[0]["id"],"english-maru-weekend-20261226")
        self.assertIn("teach_idx=456",data[0]["source"])
        self.assertEqual(data[0]["audience"],"전연령")
        self.assertFalse(unknown)

class LastGoodTest(TestCase):
    def test_fallback_preserves_latest_snapshot_for_each_source(self):
        from collect_programs import last_known
        bundled={"sources":{"a":{"checkedAt":"2026-12-19T12:10:00+09:00"},"b":{"checked":"2026-12-19"}},"events":[{"provider":"a","id":"seed"},{"provider":"b","id":"b"}]}
        remote={"sources":{"a":{"checkedAt":"2026-12-19T12:15:00+09:00"}},"events":[{"provider":"a","id":"remote"}]}
        self.assertEqual({e["id"] for e in last_known(remote,bundled)["events"]},{"remote","b"})
