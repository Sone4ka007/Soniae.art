#!/usr/bin/env python3
"""Regression tests for the collection-to-moderation fixes."""
import unittest
from datetime import date
from types import SimpleNamespace
from unittest.mock import patch
from editor_queue import reason, dedupe_pending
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

    def test_mixed_venue_talk_topic_from_description(self):
        e=self.event(title="Творческая встреча",source="Новая библиотека",categories=["встреча"],description="Обсудим техники книжной иллюстрации и графики.")
        self.assertEqual(reason(e,date(2026,12,20)),"")
        self.assertEqual(reason(dict(e,title="Лекция о налоговом вычете",description="Налоговый вычет за занятия спортом"),date(2026,12,20)),"not_art_topic")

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

    def test_duplicate_pending_preserves_curated_and_different_time(self):
        one=self.event(id="auto",time="19:00")
        richer=self.event(id="manual-weekly-1",time="19:00",description="Лекция о живописи")
        later=self.event(id="later",time="20:00")
        rows,n=dedupe_pending([one,richer,later],[])
        self.assertEqual(n,1)
        self.assertEqual({e["id"] for e in rows},{"manual-weekly-1","later"})
        rows,n=dedupe_pending([one,richer,later],[dict(one,status="approved")])
        self.assertEqual(n,2)
        self.assertEqual([e["id"] for e in rows],["later"])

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

    def test_explicit_written_exhibition_range(self):
        for text, expected in [
            ("15 декабря 2026 — 27 июня 2027",(date(2026,12,15),date(2027,6,27))),
            ("с 4 декабря 2026 по 23 января 2027",(date(2026,12,4),date(2027,1,23))),
            ("21.12 — 09.01.2027",(date(2026,12,21),date(2027,1,9))),
            ("05.05.26 - 25.01.27",(date(2026,5,5),date(2027,1,25))),
        ]:
            with self.subTest(text=text):
                self.assertEqual(collector.parse_exhibition_range(text),expected)

    def test_lecture_seed_and_related_links(self):
        seed="https://www.tretyakovgallery.ru/events/o/lektsiya-test/"
        detail='<main><h1>Лекция «Михаил Нестеров»</h1><div class="event-detail__info-date">21 января 2027 19:00</div><a href="/events/o/lektsiya-test2/">Другая лекция</a></main>'
        other='<main><h1>Лекция «Елена Поленова»</h1><div class="event-detail__info-date">28 января 2027 19:00</div></main>'
        src={"name":"Третьяковская галерея — лекции","city":"moscow","url":"https://www.tretyakovgallery.ru/edu/lektsii/","href_contains":["/events/o/"],"detail_path_regex":r"^/events/o/lektsiya-[^/]+/?$","seed_urls":[seed],"follow_seed_related":True}
        with patch.object(collector,"date",Date2026),patch.object(collector,"fetch",side_effect=lambda u: detail if u==seed else other):
            rows=collector.extract_event_links("<html></html>",src)
        self.assertEqual({(e["date"],e["time"]) for e in rows},{("2027-01-21","19:00"),("2027-01-28","19:00")})

    def test_official_talk_card_and_nota_schedule(self):
        html='<article><a href="/lektoriy-fonda-iskusstvo-naciy/klimt/">Рождество в стиле модерн</a><div>Лекция</div><div>24 декабря</div><span>в 19:00</span></article><article><a href="/lektoriy-fonda-iskusstvo-naciy/shagal/">Лекция о Марке Шагале</a><span>05 января</span><span>в 18:00</span></article>'
        src={"name":"Искусство наций","city":"moscow","url":"https://iskusstvo.org/lektoriy-fonda-iskusstvo-naciy/"}
        with patch.object(collector,"date",Date2026):
            rows=collector.extract_iskusstvo_calendar(html,src)
        self.assertEqual([(e["date"],e["time"]) for e in rows],[("2026-12-24","19:00"),("2027-01-05","18:00")])
        html='<div>19.12, СБ 16:00 6+ МАСТЕР-КЛАСС «Зимний мастер» Регистрация</div><div>28.01, ЧТ 18:00 12+ ВСТРЕЧА С ХУДОЖНИКОМ Встреча с художником-иллюстратором Юлией Сидневой Регистрация</div>'
        src={"name":"НОТА","city":"spb","url":"https://notalib.ru/kniga"}
        with patch.object(collector,"date",Date2026):
            rows=collector.extract_nota_talks(html,src)
        self.assertEqual([(e["date"],e["time"],e["title"]) for e in rows],[("2027-01-28","18:00","Встреча с художником-иллюстратором Юлией Сидневой")])

    def test_pryamaya_uses_og_title_not_ticket_faq(self):
        html='<a href="/lecture_24_12_26">искусство 16+ Лекция Москва</a>'
        detail='<head><meta property="og:title" content="Рождество с Эль Греко и Рубенсом"></head><body><h2>О скидках и оплате</h2><p>24 декабря, 19:30 четверг Прямая речь, Москва</p></body>'
        src={"name":"Прямая речь","city":"moscow","url":"https://www.pryamaya.ru/","href_contains":["pryamaya.ru/"],"detail_path_regex":r"^/[^/]+_\d{2}_\d{2}_\d{2}/?$","art_listing_card":True}
        with patch.object(collector,"date",Date2026),patch.object(collector,"fetch",return_value=detail):
            rows=collector.extract_event_links(html,src)
        self.assertEqual([(e["date"],e["time"],e["title"]) for e in rows],[("2026-12-24","19:30","Рождество с Эль Греко и Рубенсом")])

    def test_iskusstvo_detail_uses_dated_session_before_heading(self):
        html='<a href="/lektoriy-fonda-iskusstvo-naciy/shagal/">Лекция</a>'
        detail='<main><ul><li>Лекция</li><li>05 января в 18:00</li><li>06 января в 19:00</li></ul><h1>Лекция «Марк Шагал»</h1><p>История живописи художника.</p><p>Время работы с 13:00 до 20:00</p></main>'
        src={"name":"Фонд Искусство наций","city":"moscow","url":"https://iskusstvo.org/lektoriy-fonda-iskusstvo-naciy/","href_contains":["/lektoriy-fonda-iskusstvo-naciy/"],"detail_path_regex":r"^/lektoriy-fonda-iskusstvo-naciy/[^/]+/?$"}
        with patch.object(collector,"date",Date2026),patch.object(collector,"fetch",return_value=detail):
            rows=collector.extract_event_links(html,src)
        self.assertEqual({(e["date"],e["time"]) for e in rows},{("2027-01-05","18:00"),("2027-01-06","19:00")})

    def test_tretyakov_embedded_detail_link_and_range(self):
        html=r'<script>window.data={"link":"\/exhibitions\/o\/russkiy-stil\/","bad":"https://example.org/exhibitions/o/another/"}</script>'
        detail='<main><h1>Русский стиль</h1><div class="event-detail__info-date">15 декабря 2026 — 27 июня 2027</div><p>История русского искусства и графики.</p></main>'
        src={"name":"Третьяковская галерея — выставки","city":"moscow","url":"https://www.tretyakovgallery.ru/exhibitions/tekushchie-vystavki/","kind":"exhibition","href_contains":["/exhibitions/o/"],"embedded_detail_links":True,"detail_path_regex":r"^/exhibitions/o/[^/]+/?$"}
        with patch.object(collector,"date",Date2026),patch.object(collector,"fetch",return_value=detail) as request:
            rows=collector.extract_event_links(html,src)
        self.assertEqual(request.call_count,1)
        self.assertEqual(len(rows),1)
        self.assertEqual((rows[0]["date"],rows[0]["end_date"],rows[0]["time"]),("2026-12-15","2027-06-27",""))

    def test_nekrasovka_detail_url_and_time(self):
        html='<a href="/afisha/23-12-2026/9284">Архитектурное наследие</a><a href="/afisha/archive">Архив</a>'
        detail='<nav>Сегодня 20 декабря 2026 10:00</nav><main><p>23 декабря среда</p><p>19:30 16+</p><h1>Архитектурное наследие БАМа</h1><p>Презентация книги об архитектуре.</p><p>Вход свободный по предварительной регистрации.</p></main>'
        src={"name":"Библиотека им. Н. А. Некрасова","city":"moscow","url":"https://nekrasovka.ru/afisha","href_contains":["/afisha/"],"detail_path_regex":r"^/afisha/\d{2}-\d{2}-20\d{2}/\d+/?$"}
        with patch.object(collector,"date",Date2026),patch.object(collector,"fetch",return_value=detail) as request:
            rows=collector.extract_event_links(html,src)
        self.assertEqual(request.call_count,1)
        self.assertEqual(len(rows),1)
        self.assertEqual((rows[0]["date"],rows[0]["time"]),("2026-12-23","19:30"))

    def test_rusmuseum_cards_have_separate_dates(self):
        html='<section><article><div>23 декабря, 19:00</div><span>#Скоро</span><h3>Константин Коровин и проблема русского импрессионизма</h3><span>Михайловский (Инженерный) замок</span></article><article><div>15 января, 19:00</div><span>#Скоро</span><h3>Академия художеств и ее роль в развитии национального искусства</h3></article><article><div>16 января, 00:00</div><h3>Александр Иванов</h3></article><article><div>17 января, 12:00</div><h3>Экскурсия по залам</h3></article></section>'
        src={"name":"Русский музей — лекторий","city":"spb","url":"https://rusmuseum.ru/lectures/","venue":"Лекторий Русского музея"}
        with patch.object(collector,"date",Date2026):
            rows=collector.extract_rusmuseum_lectures(html,src)
        self.assertEqual(len(rows),3)
        self.assertEqual([(x["date"],x["time"]) for x in rows],[("2026-12-23","19:00"),("2027-01-15","19:00"),("2027-01-16","")])
        self.assertTrue(all(x["url_scope"]=="listing" and x["status"]=="check" for x in rows))

    def test_rsl_exhibition_date_from_written_range(self):
        html='<a href="/events/vystavka-niti-kultur/">Нити культур</a>'
        detail='<main><div>с 4 декабря 2026 по 23 января 2027</div><h1>Выставка «Нити культур»</h1><p>Традиционная вышивка и костюмы.</p></main>'
        src={"name":"Российская государственная библиотека — афиша","city":"moscow","url":"https://www.rsl.ru/events/","href_contains":["/events/"],"mixed_exhibitions":True}
        with patch.object(collector,"date",Date2026),patch.object(collector,"fetch",return_value=detail):
            rows=collector.extract_event_links(html,src)
        self.assertEqual(len(rows),1)
        self.assertEqual((rows[0]["kind"],rows[0]["end_date"]),("exhibition","2027-01-23"))

    def test_jsonld_item_list_exhibition(self):
        html='<script type="application/ld+json">{"@type":"ItemList","itemListElement":[{"@type":"ListItem","item":{"@type":"ExhibitionEvent","name":"Нити культур","startDate":"2026-12-04","endDate":"2027-01-23","url":"/events/niti/"}}]}</script>'
        src={"name":"РГБ","city":"moscow","url":"https://www.rsl.ru/events/"}
        rows=collector.extract_jsonld(html,src)
        self.assertEqual(len(rows),1)
        self.assertEqual((rows[0]["kind"],rows[0]["date"],rows[0]["end_date"]),("exhibition","2026-12-04","2027-01-23"))

    def test_ticket_listing_exhibitions(self):
        html='<article><span>15 декабря 2026 — 27 июня 2027</span><div>Русский стиль</div><div>Корпус на Кадашёвской набережной</div></article><article><span>24 ноября 2026 — 28 марта 2027</span><div>Стили и направления. От авангарда до цифрового искусства</div><div>Новая Третьяковка</div></article>'
        src={"name":"Третьяковская галерея — выставки","city":"moscow","url":"https://www.tretyakovgallery.ru/tickets/exhibitions/","kind":"exhibition","venue":"Третьяковская галерея"}
        with patch.object(collector,"date",Date2026):
            rows=collector.extract_exhibition_cards(html,src)
        self.assertEqual(len(rows),2)
        self.assertEqual([(x["title"],x["end_date"]) for x in rows],[("Русский стиль","2027-06-27"),("Стили и направления. От авангарда до цифрового искусства","2027-03-28")])
        self.assertTrue(all(x["url_scope"]=="listing" for x in rows))

    def test_live_markup_split_exhibition_dates(self):
        html='<div class="event__item"><a href="/exhibitions/o/russkiy-stil/"></a><div class="event__info"><div><span>15 декабря 2026</span><span>—</span><span>27 июня 2027</span></div><nuxt-link class="event__title">Русский стиль</nuxt-link></div><div>Корпус на Кадашёвской набережной</div></div>'
        src={"name":"Третьяковская галерея","city":"moscow","url":"https://www.tretyakovgallery.ru/tickets/exhibitions/"}
        with patch.object(collector,"date",Date2026):
            rows=collector.extract_exhibition_cards(html,src)
        self.assertEqual(len(rows),1)
        self.assertEqual((rows[0]["title"],rows[0]["end_date"],rows[0]["url"]),("Русский стиль","2027-06-27","https://www.tretyakovgallery.ru/exhibitions/o/russkiy-stil/"))
        html='<article class="affiche-card"><a href="https://new.mtmuseum.ru/barhatny-put"></a><a href="/affiche/vystavki/">Выставки</a><h2 class="affiche-card__title">Бархатный путь</h2><div class="affiche-card__date"><span>21.09.2026</span><span>—</span><span>28.02.2027</span></div><div>Музей Транспорта Москвы</div></article>'
        src={"name":"Музей транспорта Москвы","city":"moscow","url":"https://www.mtmuseum.ru/affiche/"}
        with patch.object(collector,"date",Date2026):
            rows=collector.extract_exhibition_cards(html,src)
        self.assertEqual(len(rows),1)
        self.assertEqual((rows[0]["title"],rows[0]["end_date"],rows[0]["url"]),("Бархатный путь","2027-02-28","https://new.mtmuseum.ru/barhatny-put"))

    def test_transport_exhibition_not_category(self):
        html='<article><a href="/affiche/vystavki/">Выставки</a><h2>Постоянная экспозиция</h2><p>С 15.09.2026</p></article><article><a href="/affiche/vystavki/">Выставки</a><h2>Бархатный путь</h2><div>21.09.2026 — 28.02.2027</div><div>Музей Транспорта Москвы</div></article>'
        src={"name":"Музей транспорта Москвы — выставки","city":"moscow","url":"https://www.mtmuseum.ru/affiche/","kind":"exhibition"}
        with patch.object(collector,"date",Date2026):
            rows=collector.extract_exhibition_cards(html,src)
        self.assertEqual(len(rows),1)
        self.assertEqual((rows[0]["title"],rows[0]["end_date"],rows[0]["url"]),("Бархатный путь","2027-02-28",src["url"]))

if __name__=="__main__":
    unittest.main()
