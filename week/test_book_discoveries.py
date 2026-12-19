import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

from book_discoveries import BRANCHES, new_arrivals_url, parse_new_arrivals, update_book_discoveries


def result(rows):
    return '<span class="bbs-result">검색결과 총 : ' + str(len(rows)) + '건</span>' + "".join(rows)


def row(title, code, venue, room, call, reg="ABC0001000", isbn="9781684495337"):
    return f'''<div class="row">
    <a isbn="{isbn}" manageCode="{code}" regNo="{reg}" class="name goDetail">{title}</a>
    <p>저자 : Priddy Books</p><p>소장도서관 : {venue}</p>
    <span><b>{room}</b> [{call}]</span></div>'''


class BookDiscoveriesTest(unittest.TestCase):
    def test_curious_books_are_filtered_and_prioritized(self):
        slug = "english-maru"
        code, venue = BRANCHES[slug]
        rows = [
            row("A long story", code, venue, "2층 성인·아동", "CHW 842"),
            row("An adult book", code, venue, "2층 성인·아동", "W 842"),
            row("See, Touch, Feel : Busy Book", code, venue, "1층 유아원서", "BW 375.1"),
            row("다른 언어책", code, venue, "1층 유아원서", "BW 375.1"),
            row("Wrong library", "MK", "김영삼도서관", "1층 유아원서", "BW 375.1"),
        ]
        picks = parse_new_arrivals(result(rows), slug, "2026-12-19")
        self.assertEqual([book["title"] for book in picks], ["See, Touch, Feel : Busy Book"])
        self.assertEqual(picks[0]["query"], "See, Touch, Feel")
        self.assertEqual(picks[0]["isbn"], "9781684495337")
        self.assertNotIn("available", picks[0])
        self.assertEqual(parse_qs(urlparse(picks[0]["source"]).query)["manageCode"], ["MC"])
        self.assertEqual(parse_qs(urlparse(new_arrivals_url("MC")).query)["libraryCodes"], ["MC"])

    def test_parse_failure_is_not_confused_with_empty(self):
        with self.assertRaises(ValueError):
            parse_new_arrivals("<html>login</html>", "kys", "2026-12-19")
        with self.assertRaises(ValueError):
            parse_new_arrivals(result([row("Wrong", "MK", "김영삼도서관", "유아원서", "BW 123")]),
                               "english-maru", "2026-12-19")
        self.assertEqual(parse_new_arrivals(result([]), "kkamangdol", "2026-12-19"), [])

    def test_preserves_previous_on_failure_and_deduplicates(self):
        old = {"title": "Once upon a time", "reason": "old record", "addedAt": "2026-12-01"}
        previous = {"version": 1, "byLibrary": {"english-maru": [old], "kys": [old]}}
        replacement = {"title": "Once upon a time!", "reason": "new version"}
        new = {"title": "A new title"}

        def fetch(slug, date):
            if slug == "kys":
                raise OSError("timeout")
            return [replacement, new] if slug == "english-maru" else []

        with patch("book_discoveries._fetch_branch", side_effect=fetch):
            output = update_book_discoveries(previous)
        self.assertEqual(output["byLibrary"]["english-maru"], [old, new])
        self.assertEqual(output["byLibrary"]["kys"], [old])
        self.assertEqual(output["sourceStatus"]["kys"]["state"], "unavailable")
        self.assertEqual(output["sourceStatus"]["english-maru"]["new"], 1)


if __name__ == "__main__":
    unittest.main()
