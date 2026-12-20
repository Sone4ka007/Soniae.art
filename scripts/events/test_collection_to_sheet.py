#!/usr/bin/env python3
"""Regression tests for the collection-to-moderation fixes."""
import unittest
from datetime import date
from types import SimpleNamespace
from unittest.mock import patch
from editor_queue import reason
import collect_jsonld as collector

class Date2026(date):
    @classmethod
    def today(cls): return cls(2026,12,20)

class QueueTests(unittest.TestCase):
    def event(self, **kw):
        raw=dict(id="event-1",status="new",kind="event",city="moscow",
                 title="Архитектурные утопии",source="Фонд Ruarts — события",
                 categories=["лекция"],date="2026-12-26",
                 discovered_at="2026-12-20",url="https://example.org/actual-event")
        raw.update(kw)
        return raw

    def test_art_lecture_category(self):
        self.assertEqual(reason(self.event(title="Ноты восстановления"),date(2026,12,20)),"")

    def test_ongoing_exhibition_short_title(self):
        e=self.event(kind="exhibition",title="Опушка",source="ЦСИ Винзавод",
                     date="2026-12-09",end_date="2027-01-20",categories=["выставка"])
        self.assertEqual(reason(e,date(2026,12,20)),"")
        self.assertEqual(reason(dict(e,end_date="2026-12-19"),date(2026,12,20)),"past_or_missing_date")

    def test_open_call_primary(self):
        e=self.event(kind="open_call",date="2027-01-20",title="Премия СКАН",categories=["open-call"])
        self.assertEqual(reason(e,date(2026,12,20)),"")
        self.assertEqual(reason(dict(e,url="https://www.curatorspace.com/opportunities/detail/1"),date(2026,12,20)),"aggregator_requires_primary")

    def test_no_old_or_rejected(self):
        self.assertEqual(reason(self.event(status="rejected"),date(2026,12,20)),"reviewed_or_invalid_status")
        self.assertEqual(reason(self.event(date="2026-12-19"),date(2026,12,20)),"past_or_missing_date")
        self.assertEqual(reason(self.event(status="approved",date="2025-01-01"),date(2026,12,20)),"")

    def test_no_boilerplate_or_children(self):
        self.assertEqual(reason(self.event(title="Регистрация на событие"),date(2026,12,20)),"generic_title")
        self.assertEqual(reason(self.event(title="Мастер-класс для детей"),date(2026,12,20)),"children")
        self.assertEqual(reason(self.event(title="Обычная экскурсия",categories=["экскурсия"]),date(2026,12,20)),"ordinary_tour")

class CollectorTests(unittest.TestCase):
    def test_utf8_without_http_charset(self):
        r=SimpleNamespace(content="Презентация книги".encode(),encoding="ISO-8859-1")
        self.assertEqual(collector.response_text(r),"Презентация книги")

    def test_listing_year_boundary(self):
        today=date(2026,12,20)
        self.assertEqual(collector.parse_listing_date("14 января",today),date(2027,1,14))
        self.assertEqual(collector.parse_listing_date("14.01.27",today),date(2027,1,14))
        self.assertEqual(collector.parse_listing_date("27.12.26",today),date(2026,12,27))
        self.assertEqual(collector.parse_date("2027-01-14",True),date(2027,1,14))

    def test_zotov_split_date(self):
        html='<article><span>Скоро</span><div>25.12.26 / 19:00</div><div>Мастер-класс</div><a href="/events/collage/">Предновогодний тотальный коллаж</a><button>Купить билет</button></article>'
        src={"name":"Центр Зотов","city":"moscow","url":"https://centrezotov.ru/events/"}
        with patch.object(collector,"date",Date2026):
            rows=collector.extract_zotov(html,src)
        self.assertEqual(len(rows),1)
        self.assertEqual((rows[0]["date"],rows[0]["time"],rows[0]["title"]),("2026-12-25","19:00","Предновогодний тотальный коллаж"))

    def test_russian_museum_lectures_link(self):
        html='<a href="/lectures/Lecture-1/">Лекция</a>'
        detail='<main><h1>Пейзаж в живописи</h1><p>13 января 2027 19:00 - 20:30</p><p>Лекция об истории русского искусства.</p></main>'
        src={"name":"Русский музей — лекторий","city":"spb","url":"https://rusmuseum.ru/lectures/","href_contains":["/lectures/"],"exclude_paths":["/lectures/"]}
        with patch.object(collector,"date",Date2026),patch.object(collector,"fetch",return_value=detail):
            rows=collector.extract_event_links(html,src)
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]["date"],"2027-01-13")
        self.assertIn("лекция",rows[0]["categories"])

if __name__=="__main__":
    unittest.main()
