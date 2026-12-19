from datetime import datetime,timezone
from unittest import TestCase
from unittest.mock import patch
from posters import enrich,parse_detail,classify,safe_url,PAGE

HOST="https://umppa.seoul.go.kr"
PAGE_A=HOST+"/icare/user/bbs/BD_selectBbs.do?q_bbsCode=1028&q_bbscttSn=10"
PAGE_B=HOST+"/icare/user/kidsCafeProgrm/BD_selectKidsCafeProgrm.do?q_progrmSn=20"
IMAGE="/icare/webcontent/ckeditor/2026/12/1/real-poster.jpg"
NOW=datetime(2026,12,19,5,tzinfo=timezone.utc)

class PosterTest(TestCase):
    def test_read_only_official_detail_scopes(self):
        for provider,klass,url in (("kids-notices","list_view_con",PAGE_A),("seoul-kids","pg_view_info2",PAGE_B)):
            html=f"""<p>외부 영어 프로그램</p><div class="{klass} test">
            <p>미술 수업<img alt="크리스마스 카드" src="{IMAGE}" />
            <img alt="evil" data-src="https://elsewhere.example{IMAGE}" />
            <img src="https://umppa.seoul.go.kr:8444{IMAGE}"/>
            <img src="/icare/resources/common/logo.png"></p>
            <script>영어 수업</script></div><p>외부 영어</p>"""
            body,images=parse_detail(html,provider,url)
            self.assertEqual(images,[HOST+IMAGE])
            self.assertIn("크리스마스 카드",body)
            self.assertNotIn("영어",body)
            self.assertNotIn("evil",body)
        self.assertIsNone(safe_url(PAGE_A.replace("https://","http://"),PAGE))
        self.assertIsNone(safe_url(PAGE_A.replace("https://","https://example@"),PAGE))

    def test_topics_require_actual_activity(self):
        self.assertEqual(classify("동작영어마루도서관 키즈카페 시설이용 안내")[0],[])
        self.assertEqual(classify("원어민 그림책을 읽고 크리스마스 카드를 만들기")[0],
                         ["영어","그림책·독서","미술·만들기"])
        self.assertIn("신체놀이",classify("신규 프로그램: 유리드믹스")[0])

    def test_both_sources_get_ocr_and_cache_metadata(self):
        notice={"source":PAGE_A}
        event={"source":PAGE_B,"provider":"seoul-kids"}
        data={"sources":{"kids-notices":{"notices":[notice]}},"events":[event]}
        def response(url,*_):
            k="list_view_con" if url==PAGE_A else "pg_view_info2"
            return f'<div class="{k}"><img src="{IMAGE}"></div>'.encode()
        with patch("posters.prepare_engine",return_value="tesseract"),patch("posters.fetch",side_effect=response),patch("posters.read_image",return_value="크리스마스 카드 만들기, Hello English"):
            enrich(data,{},NOW)
        for row in (notice,event):
            self.assertEqual(row["detailBasis"],"poster")
            self.assertEqual(row["detailTags"],["영어","미술·만들기"])
            self.assertNotIn("ocr",row)
        newer={"sources":{"kids-notices":{"notices":[{"source":PAGE_A}]}},"events":[]}
        with patch("posters.prepare_engine",return_value="tesseract"),patch("posters.fetch") as fetch:
            enrich(newer,data,NOW)
            fetch.assert_not_called()
        self.assertEqual(newer["sources"]["kids-notices"]["notices"][0]["detailTags"],notice["detailTags"])
