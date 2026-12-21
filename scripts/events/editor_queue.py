"""Editorial queue selection, shared by the Sheet exporter and diagnostics.

Only pending rows pass these filters. Reviewed decisions and the archived
approved history are never altered by this module.
"""
import re
from datetime import date, datetime
from urllib.parse import urlsplit, urlunsplit
from zoneinfo import ZoneInfo

ARCHIVE_CUTOFF = "2026-10-30"
GENERIC_TITLES = {
    "мероприятия", "наши события", "новости", "государственный эрмитаж",
    "музыка", "афиша", "события", "выставки", "лекция", "встреча",
    "мастер-класс", "дети", "регистрация на событие", "подписка на рассылку",
    "название требует проверки", "купить билет", "подробнее", "курсы", "воркшопы", "лекторий", "о скидках и оплате", "о билетах", "о трансляции", "подробнее о билетах"
}
ART_SOURCES = (
    "третьяковская", "русский музей", "росфото", "гараж", "центр зотов",
    "манеж", "гэс-2", "новая голландия", "школа дизайна", "простая школа", "музей az",
    "музей архитектуры", "открытые мастерские", "масловка", "кгалерея",
    "kgallery", "фото департамент", "фотодепартамент", "пушкинская-10",
    "музей современного искусства", "ммома", "винзавод",
    "ruarts", "эрарта", "борей", "артмуза", "гроунд", "граунд",
    "пушкинский музей", "гмии", "эрмитаж", "музей искусства",
    "мультимедиа арт", "библиотека комиксов", "библиотека книжной графики",
    "центр манги", "школа родченко", "про арте", "британская высшая школа дизайна",
    "центр вознесенского", "стрит-арт", "artplay", "куб — события",
    "искусство наций", "музей дали и пикассо", "музей зиларт", "мисп — тематические лекции", "прямая речь» — искусство", "открытый клуб", "бкц «нота»"
)
ART_TOPICS = (
    "лекция", "мастер-класс", "воркшоп", "наброс", "рисунок", "рисован",
    "иллюстрац", "фотограф", "книг", "зин", "график", "художник",
    "живопис", "дизайн", "типограф", "плакат", "керамик", "резиденц",
    "биеннале", "artist", "open call", "опен-колл", "выставк", "вернисаж",
    "искусств", "архитектур", "комикс", "анимац", "коллаж", "скульптур",
    "куратор", "арт-практик", "арт-территори", "арт-мастерск", "арт-резид"
)
ART_CATEGORIES = {
    "выставка", "exhibition", "вернисаж", "открытие выставки",
    "наброски", "рисование", "иллюстрация", "фотография", "анимация",
    "дизайн", "живопись", "комиксы", "книжная графика"
}
AGGREGATOR_HOSTS = ("ewert.ru", "curatorspace.com", "artconnect.com", "on-the-move.org")

def active(e, today):
    try:
        start = date.fromisoformat(str(e.get("date") or ""))
        if e.get("kind") == "exhibition" and e.get("end_date"):
            end = date.fromisoformat(str(e["end_date"]))
            return end >= today and end >= start
        return start >= today
    except (TypeError, ValueError):
        return False

def reason(e, today=None):
    today = today or datetime.now(ZoneInfo('Europe/Moscow')).date()
    status = str(e.get("status", "")).strip()
    if status == "approved":
        return ""
    if status not in ("new", "check"):
        return "reviewed_or_invalid_status"
    if not active(e, today):
        return "past_or_missing_date"
    if e.get("availability") in ("cancelled", "postponed"):
        return "cancelled_or_postponed"
    title = str(e.get("title") or "").strip().lower()
    source = str(e.get("source") or "").lower()
    try:
        url = urlsplit(str(e.get("url") or ""))
    except ValueError:
        return "no_source_link"
    if url.scheme not in ("http", "https") or not url.netloc:
        return "no_source_link"
    if not title or title in GENERIC_TITLES or len(title) < 3:
        return "generic_title"
    if re.search(r"[ÐÑ][\x80-\xbf]|проверка браузера|подпишитесь и получайте|подписаться на рассылку", title, re.I):
        return "broken_or_boilerplate_title"
    if "invalid_title_from_description" in str(e.get("review_reason") or ""):
        return "invalid_title_from_description"
    if any(x in title for x in ("детская", "для детей", "школьников", "семейная экскурсия", "юного эстета", "для малышей")):
        return "children"
    # An age mark on an exhibition (including 0+) is an admission rating,
    # not a children's programme. A very young age in an event title is.
    if e.get("kind") == "event" and re.search(r"(?<!\d)[0-7]\s*\+", title):
        return "children"
    cats=e.get("categories") or []
    if isinstance(cats,str):
        cats=cats.split(",")
    cats={str(x).strip().lower() for x in cats}
    if any("экскурс" in c or "медиац" in c for c in cats) or "экскурсия" in title:
        if not any(t in title for t in ("кураторск", "авторск", "с художником", "с куратором", "художник провед")):
            return "ordinary_tour"
    if str(e.get("id","")).startswith("manual-weekly-") or source == "соня go — события":
        return ""
    if str(e.get("discovered_at") or "") <= ARCHIVE_CUTOFF:
        return "archived_queue"
    # Open calls on discovery aggregators need a primary organiser link
    # before being sent to the editor. Non-aggregator links remain reviewable.
    if e.get("kind") == "open_call":
        host=(url.hostname or "").lower()
        if any(host == h or host.endswith("." + h) for h in AGGREGATOR_HOSTS):
            return "aggregator_requires_primary"
        if re.search(r"^(?:финал|итоги|награждение)\b", title):
            return "not_an_open_call"
        return ""
    if e.get("kind") == "exhibition" or cats & ART_CATEGORIES:
        return ""
    # Recognise the actual topic/type of an event, not just a hard-coded
    # source label. For art venues, relevant programme categories suffice.
    # Format alone is not a subject. Search descriptions for concrete visual
    # art topics, including meetings whose short title alone is ambiguous.
    topic_words=tuple(w for w in ART_TOPICS if w not in ("лекция","мастер-класс","воркшоп","книг","искусств")) + (
        "изобразительн","художественн","арт-","искусствовед","иконопис",
        "миниатюр","гравюр","мозаик","сюрреал","авангард","импрессиони",
        "вышив","визуальн","искусство","искусства","искусстве","киноанимац","мультипликац","манга","натур",
        "живописц","история искусства","истории искусства","современное искусство",
        "современного искусства","книжная","книжной","книжного","альбом худож"
    )
    if any(w in title for w in topic_words):
        return ""
    if any(word in source for word in ART_SOURCES):
        if cats & {"лекция","встреча","мастер-класс","воркшоп","презентация",
                   "фестиваль","семинар","дискуссия","перформанс","диалог",
                   "кинопоказ","спецпоказ","программа"}:
            return ""
        if any(word in str(e.get("description") or "").lower() for word in ART_TOPICS):
            return ""
    talk=cats & {"лекция","встреча","дискуссия","диалог","презентация","семинар","воркшоп","мастер-класс"} or re.search(r"лекци|встреч|дискусси|паблик-ток|разговор|бесед|презентац",title)
    if talk:
        description=str(e.get("description") or "").lower()
        if any(w in description for w in topic_words):
            return ""
    return "not_art_topic"

def show_in_editor(e, today=None):
    return not reason(e, today)


def duplicate_identity(e):
    """Only collapse an exact occurrence, not different sessions on one URL."""
    try:
        p=urlsplit(str(e.get("url") or ""))
        if p.scheme not in ("https","http") or not p.netloc:
            return None
        url=urlunsplit((p.scheme.lower(),p.netloc.lower().removeprefix("www."),p.path.rstrip("/"),p.query,""))
    except ValueError:
        return None
    title=re.sub(r"\W+","",str(e.get("title") or "").lower())
    if not title:
        return None
    return (e.get("city"),e.get("kind"),e.get("date"),e.get("time") or "",title,url)


def dedupe_pending(pending, reviewed):
    """Keep editorial history, avoid showing a duplicate pending occurrence."""
    decided={duplicate_identity(e) for e in reviewed
             if e.get("status") in ("approved","rejected")}
    chosen={}
    unknown=[]
    count=0
    def score(e):
        return (bool(e.get("editor_overrides")),str(e.get("id","")).startswith("manual"),
                bool(e.get("description")),bool(e.get("address")),len(str(e.get("description") or "")))
    for e in pending:
        key=duplicate_identity(e)
        if key is None:
            unknown.append(e)
            continue
        if key in decided:
            count+=1
            continue
        if key in chosen:
            count+=1
            if score(e)>score(chosen[key]):
                chosen[key]=e
        else:
            chosen[key]=e
    return list(chosen.values())+unknown,count
