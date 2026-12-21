#!/usr/bin/env python3
import hashlib, html as html_lib, json, re, sys, time, urllib.request
import requests
import urllib3
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urljoin, urlparse
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / "events/sources.json"
DB = ROOT / "content/events.json"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"
BROWSER_HEADERS = {
    "User-Agent": UA,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.8",
    "Accept-Encoding": "identity",  # some origins advertise gzip but send plain HTML
    "Cache-Control": "no-cache",
    "Pragma": "no-cache",
    "Upgrade-Insecure-Requests": "1",
}
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

EN_MONTHS = {
    "january":1,"jan":1,"february":2,"feb":2,"march":3,"mar":3,"april":4,"apr":4,
    "may":5,"june":6,"jun":6,"july":7,"jul":7,"august":8,"aug":8,
    "september":9,"sep":9,"sept":9,"october":10,"oct":10,"november":11,"nov":11,
    "december":12,"dec":12
}

MONTHS = {
    "января":1,"янв":1,"февраля":2,"фев":2,"марта":3,"мар":3,
    "апреля":4,"апр":4,"мая":5,"май":5,"июня":6,"июн":6,
    "июля":7,"июл":7,"августа":8,"авг":8,"сентября":9,"сен":9,"сент":9,
    "октября":10,"окт":10,"ноября":11,"ноя":11,"декабря":12,"дек":12
}
EVENT_TYPES = [
    "лекция","диалог","мастер-класс","воркшоп","концерт","перформанс","экскурсия",
    "кинопоказ","спецпоказ","фестиваль","конференция","презентация","встреча",
    "публичная программа","медиаторский тур","игра","лаборатория","семинар",
    "творческое занятие","событие","программа","опен-колл","выставка"
]
GES2_NON_EVENT_PATHS = {
    "/concert-hall","/programme","/program","/calendar","/about","/contacts",
    "/visit","/building","/residencies","/shop","/cafe"
}
GES2_NON_EVENT_TITLES = {
    "концертный зал","программа","programme","program"
}

SKIP_TITLES = {
    "купить билет","купить билеты","зарегистрироваться","регистрация","подать заявку",
    "подробнее","все события","смотреть все","архив","читать далее","показать ещё",
    "показать еще","единый билет","следующий день","предыдущий день",
    "more details","see more","learn more","условия участия","о событии","об этом событии",
    "будущие выставки","текущие выставки","выставки",
    "подписка на рассылку","подписаться на рассылку"
}

def load_json(path, default):
    try:
        return json.loads(path.read_text("utf-8"))
    except FileNotFoundError:
        return default

def clean(value):
    if value is None:
        return ""
    if not isinstance(value, str):
        value = str(value)
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", value)).strip()

def stable_id(city, dt, title):
    digest = hashlib.sha1(title.encode("utf-8")).hexdigest()[:10]
    return f"{city}-{dt}-{digest}"

def response_text(response):
    # requests defaults text/html without an explicit HTTP charset to
    # ISO-8859-1, which corrupts UTF-8 Cyrillic. Prefer a valid UTF-8
    # payload; retain the site's declared/detected encoding otherwise.
    try:
        return response.content.decode("utf-8-sig")
    except UnicodeDecodeError:
        return response.content.decode(response.encoding or response.apparent_encoding or "utf-8", errors="replace")

def fetch(url):
    last_error = None
    host = urlparse(url).netloc.lower()
    for attempt in range(3):
        try:
            # requests/certifi is more reliable than urllib on museum sites with
            # non-standard certificate chains; browser-like headers also avoid
            # simple bot blocks such as the Museum of Moscow 403 response.
            r = requests.get(url, headers=BROWSER_HEADERS, timeout=30, allow_redirects=True)
            if r.status_code == 403:
                # Some sites key off fetch metadata as well as User-Agent.
                retry_headers = dict(BROWSER_HEADERS)
                retry_headers.update({
                    "Sec-Fetch-Dest": "document",
                    "Sec-Fetch-Mode": "navigate",
                    "Sec-Fetch-Site": "none",
                    "Sec-Fetch-User": "?1",
                })
                r = requests.get(url, headers=retry_headers, timeout=30, allow_redirects=True)
            if r.status_code >= 400:
                r.raise_for_status()
            return response_text(r)
        except requests.exceptions.SSLError as exc:
            last_error = exc
            # Hermitage currently serves a certificate chain that fails in the
            # GitHub runner. For this public, read-only HTML source only, retry
            # without certificate verification rather than dropping the museum.
            if "hermitagemuseum.org" in host:
                try:
                    r = requests.get(url, headers=BROWSER_HEADERS, timeout=30,
                                     allow_redirects=True, verify=False)
                    r.raise_for_status()
                    return response_text(r)
                except Exception as fallback_exc:
                    last_error = fallback_exc
        except Exception as exc:
            last_error = exc
        if attempt < 2:
            time.sleep(1.5 * (attempt + 1))
    raise last_error

def parse_date(text, require_year=True, default_year=None):
    t = clean(text).lower().replace("ё","е")
    iso = re.search(r"(?<!\d)(20\d{2})-(\d{2})-(\d{2})(?!\d)", t)
    if iso:
        try:
            return date(int(iso.group(1)), int(iso.group(2)), int(iso.group(3)))
        except ValueError:
            return None
    m = re.search(r"(?<!\d)(\d{1,2})[./](\d{1,2})[./](\d{2,4})(?!\d)", t)
    if m:
        y = int(m.group(3))
        if y < 100: y += 2000
        try:
            return date(y, int(m.group(2)), int(m.group(1)))
        except ValueError:
            return None
    month_pat = "|".join(sorted(MONTHS, key=len, reverse=True))
    if require_year:
        m = re.search(rf"(?<!\d)(\d{{1,2}})\s+({month_pat})\.?\s+(20\d{{2}})", t)
        if not m:
            return None
        y = int(m.group(3))
    else:
        m = re.search(rf"(?<!\d)(\d{{1,2}})\s+({month_pat})\.?(?:\s+(20\d{{2}}))?", t)
        if not m:
            return None
        y = int(m.group(3)) if m.group(3) else int(default_year or date.today().year)
    try:
        return date(y, MONTHS[m.group(2)], int(m.group(1)))
    except ValueError:
        return None

def parse_listing_date(text, today=None):
    """Parse compact museum listing dates without inventing a year for old posts."""
    today = today or date.today()
    t = clean(text).lower()
    explicit = parse_date(t, require_year=True)
    if explicit:
        return explicit
    m = re.search(r"(?<!\d)(\d{1,2})[./](\d{1,2})(?![./\d])", t)
    if m:
        try:
            d = date(today.year, int(m.group(2)), int(m.group(1)))
            # A December listing viewed in January can refer to next year;
            # never silently roll old dates forward by an entire year.
            if d < today - timedelta(days=45) and today.month >= 11 and d.month <= 2:
                d = date(today.year + 1, d.month, d.day)
            return d
        except ValueError:
            return None
    d = parse_date(t, require_year=False, default_year=today.year)
    if d and today.month >= 11 and d.month <= 2 and d < today - timedelta(days=45):
        d = d.replace(year=today.year + 1)
    return d

def parse_deadline(text):
    d=parse_date(text,require_year=True)
    if d:
        return d
    t=clean(text).lower().replace(",", " ")
    month_pat="|".join(sorted(EN_MONTHS,key=len,reverse=True))
    m=re.search(rf"(?<!\\d)(\\d{{1,2}})\\s+({month_pat})\\.?\\s+(20\\d{{2}})",t,re.I)
    if not m:
        m=re.search(rf"({month_pat})\\.?\\s+(\\d{{1,2}})\\s+(20\\d{{2}})",t,re.I)
        if m:
            try: return date(int(m.group(3)),EN_MONTHS[m.group(1).lower()],int(m.group(2)))
            except ValueError: return None
        return None
    try: return date(int(m.group(3)),EN_MONTHS[m.group(2).lower()],int(m.group(1)))
    except ValueError: return None

def parse_exhibition_range(text):
    t=clean(text).lower().replace("ё","е")
    # The official Tretyakov/RSL exhibition pages use written months and
    # either "—" or "по": 15 декабря 2026 — 27 июня 2027.
    month_pat = "|".join(sorted(MONTHS, key=len, reverse=True))
    m = re.search(rf"(?<!\d)(\d{{1,2}})\s+({month_pat})\.?\s*(20\d{{2}})?\s*(?:г\.?\s*)?(?:[-–—]|по)\s*(\d{{1,2}})\s+({month_pat})\.?\s*(20\d{{2}})?", t)
    if m and (m.group(3) or m.group(6)):
        sm, em = MONTHS[m.group(2)], MONTHS[m.group(5)]
        sy = int(m.group(3)) if m.group(3) else int(m.group(6)) - (sm > em)
        ey = int(m.group(6)) if m.group(6) else sy + (em < sm)
        try:
            start, end = date(sy, sm, int(m.group(1))), date(ey, em, int(m.group(4)))
            if end >= start:
                return start, end
        except ValueError:
            pass
    # 24.04-04.11.2026 / 24.04 — 04.11.2026
    m=re.search(r"(?<!\d)(\d{1,2})[./](\d{1,2})\s*[-–—]\s*(\d{1,2})[./](\d{1,2})[./](20\d{2})(?!\d)",t)
    if m:
        try:
            y=int(m.group(5))
            return date(y-(int(m.group(2))>int(m.group(4))),int(m.group(2)),int(m.group(1))), date(y,int(m.group(4)),int(m.group(3)))
        except ValueError:
            pass
    # 09.09.2026-25.10.2026 and 05.05.26 — 25.01.27
    m=re.search(r"(?<!\d)(\d{1,2})[./](\d{1,2})[./](20\d{2}|\d{2})\s*[-–—]\s*(\d{1,2})[./](\d{1,2})[./](20\d{2}|\d{2})(?!\d)",t)
    if m:
        try:
            return date(int(m.group(3))+(2000 if len(m.group(3))==2 else 0),int(m.group(2)),int(m.group(1))), date(int(m.group(6))+(2000 if len(m.group(6))==2 else 0),int(m.group(5)),int(m.group(4)))
        except ValueError:
            pass
    return None,None

def parse_time(text):
    m = re.search(r"(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)", clean(text))
    return f"{int(m.group(1)):02d}:{m.group(2)}" if m else ""

def parse_event_page_time(text, host=""):
    t=clean(text)

    # Explicit event labels beat generic museum opening hours.
    m=re.search(
        r"(?:время|начало(?:\s+мероприятия)?|начало\s+в)\s*[:—–-]?\s*"
        r"(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)",
        t, re.I
    )
    if m:
        return f"{int(m.group(1)):02d}:{m.group(2)}"

    # Prefer a clock value attached to an event date. This works for both
    # 30.09.2026, 19:00 and 30 сентября 2026 19.00.
    patterns=[
        r"(?<![\d./])\d{1,2}[./]\d{1,2}(?:[./](?:20\d{2}|\d{2}))?(?![\d./])\s*(?:г\.)?\s*[,/|]?\s*"
        r"(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)",
        r"\d{1,2}\s+[а-яё]{3,10}(?:\s+20\d{2})?\s*(?:г\.)?\s*[,/|]?\s*"
        r"(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)"
    ]
    for pattern in patterns:
        m=re.search(pattern,t,re.I)
        if m:
            return f"{int(m.group(1)):02d}:{m.group(2)}"

    if "jewish-museum.ru" in (host or "").lower():
        # Some Jewish Museum pages put the start only in the Program section,
        # while the page also contains the museum's opening hours.
        m=re.search(
            r"Программа.{0,1200}?\(\s*([01]?\d|2[0-3])[:.]([0-5]\d)",
            t, re.I
        )
        if m:
            return f"{int(m.group(1)):02d}:{m.group(2)}"

    # A bare clock may be opening hours, a duration, or a related event.
    return ""

def parse_ru_date_range(text, default_year=None):
    start,end=parse_exhibition_range(text)
    if start and end:
        return start,end
    t=clean(text).lower().replace("ё","е")
    month_pat="|".join(sorted(MONTHS,key=len,reverse=True))
    # 10 октября — 11 октября 2026 / 01 сентября — 11 октября 2026
    m=re.search(rf"(?<!\d)(\d{{1,2}})\s+({month_pat})\s*[-–—]\s*(\d{{1,2}})\s+({month_pat})\.?\s*(20\d{{2}})?",t,re.I)
    if m:
        end_year=int(m.group(5) or default_year or date.today().year)
        sm=MONTHS[m.group(2)]; em=MONTHS[m.group(4)]
        start_year=end_year-1 if sm>em else end_year
        try:
            return date(start_year,sm,int(m.group(1))),date(end_year,em,int(m.group(3)))
        except ValueError:
            pass
    # 10–11 октября 2026
    m=re.search(rf"(?<!\d)(\d{{1,2}})\s*[-–—]\s*(\d{{1,2}})\s+({month_pat})\.?\s*(20\d{{2}})?",t,re.I)
    if m:
        y=int(m.group(4) or default_year or date.today().year)
        try:
            return date(y,MONTHS[m.group(3)],int(m.group(1))),date(y,MONTHS[m.group(3)],int(m.group(2)))
        except ValueError:
            pass
    return None,None

def event_context(text,title,limit=1800):
    t=clean(text)
    needle=clean(title)
    if needle:
        i=t.lower().find(needle.lower())
        if i>=0:
            return t[i:i+limit]
    return t[:limit]

def parse_price(text):
    t = clean(text)
    # Explicit money always wins over generic "Бесплатные" navigation/filter
    # text that may also be present on the same page.
    m = re.search(r"(?<!\d)(\d[\d\s\u00a0]{0,7})\s*(?:₽|руб(?:лей|ля|ль|\.)?\b)", t, re.I)
    if m:
        try:
            value=int(re.sub(r"\D","",m.group(1)))
            return value, f"{value} ₽"
        except Exception:
            pass
    if re.search(r"бесплат|вход\s+свобод", t, re.I):
        return 0, "Бесплатно"
    return None, ""

TITLE_PREFIXES = tuple(sorted(set(EVENT_TYPES + [
    "открытие выставки","презентация книги","презентация альбома","паблик-ток",
    "круглый стол","дискуссия","artist talk","open call"
]), key=len, reverse=True))

TITLE_META_RE = re.compile(
    r"^(?:[•·▪▫◦—–-]+\\s*)?(?:(?:\\d{1,2}[./]\\d{1,2}(?:[./]20\\d{2})?|"
    r"\\d{1,2}\\s+[а-яё]{3,10}(?:\\s+20\\d{2})?)\\s*[,|—–-]*\\s*)?"
    r"(?:(?:[01]?\\d|2[0-3]):[0-5]\\d\\s*[,|—–-]*\\s*)?",
    re.I
)

DESCRIPTION_START_RE = re.compile(
    r"^(?:на\\s+(?:лекции|встрече|занятии|мастер-классе)|"
    r"на\\s+новой\\s+встрече|в\\s+(?:библиотеке|музее|галерее)|"
    r"сегодня\\b|этим\\s+(?:летом|вечером|утром)|"
    r"мы\\s+(?:будем|поговорим|разберем|обсудим)|"
    r"вы\\s+(?:увидите|узнаете|сможете)|"
    r"приглашаем\\b|будущая\\s+встреча|"
    r"у\\s+каждого\\s+человека|нас\\s+с\\s+детства|"
    r"человек\\s+начинает|переезд\\s+это|"
    r"герой\\s+(?:романа|фильма)|по\\s+этому\\s+поводу)",
    re.I
)

def normalize_event_title(value):
    title=clean(value).replace("�","")
    title=TITLE_META_RE.sub("",title).strip()
    title=re.sub(r"^(?:событие|мероприятие)\\s*[:—–-]\\s*","",title,flags=re.I)
    title=re.sub(r"\\s+(?:подробнее|регистрация|купить билет)\\s*$","",title,flags=re.I)
    title=title.strip(" \\t\\n|—–-·•")
    # Preserve a formal event-type prefix plus a quoted title, while dropping
    # explanatory prose that accidentally follows it.
    prefix_pat="|".join(re.escape(x) for x in TITLE_PREFIXES)
    m=re.match(rf"^((?:{prefix_pat})\\s+)?([«\"])(.{4,180}?)[»\"]",title,re.I)
    if m:
        prefix=clean(m.group(1) or "")
        quoted=clean(m.group(3))
        if prefix:
            return f"{prefix} «{quoted}»"
        return f"«{quoted}»"
    return title

def title_looks_like_description(value):
    title=normalize_event_title(value)
    if not title:
        return True
    words=title.split()
    sentences=len(re.findall(r"[.!?](?:\\s|$)",title))
    starts_with_type=any(title.lower().startswith(x.lower()) for x in TITLE_PREFIXES)
    if title.startswith((".",",",";",":")):
        return True
    if DESCRIPTION_START_RE.search(title):
        return True
    if len(title)>180 and not starts_with_type:
        return True
    if len(words)>24 and not starts_with_type:
        return True
    if sentences>=2 and len(words)>16 and not starts_with_type:
        return True
    return False

def extract_page_title(url):
    try:
        html=fetch(url)
    except Exception:
        return ""
    soup=BeautifulSoup(html,"html.parser")
    candidates=[]
    for attrs in ({"property":"og:title"},{"name":"twitter:title"}):
        node=soup.find("meta",attrs=attrs)
        if node and node.get("content"):
            candidates.append(node.get("content"))
    h1=soup.find("h1")
    if h1:
        candidates.append(h1.get_text(" ",strip=True))
    if soup.title:
        candidates.append(soup.title.get_text(" ",strip=True))
    host=urlparse(url).netloc.lower()
    for candidate in candidates:
        title=normalize_event_title(candidate)
        title=re.sub(r"\\s*[|—-]\\s*(?:Timepad|Афиша|Билеты|Главная).*$","",title,flags=re.I)
        if host:
            title=re.sub(r"\\s*[|—-]\\s*[^|—]{2,70}$","",title).strip()
        if title and not title_looks_like_description(title) and len(title)<=180:
            return title
    return ""

def make_event(src, dt, tm, title, url, description="", venue="", address="", price=None,
               price_text="", registration=None, categories=None, status="new", reason=""):
    raw_title=clean(title)
    normalized_title=normalize_event_title(raw_title)
    bad_title=title_looks_like_description(normalized_title)
    display_title=normalized_title if not bad_title else "Название требует проверки"
    if bad_title:
        status="check"
        reason=(reason+", " if reason else "")+"invalid_title_from_description"
    return {
        "id": stable_id(src["city"], dt, raw_title or url),
        "status": status,
        "kind": src.get("kind","event"),
        "city": src["city"],
        "date": dt,
        "time": tm,
        "title": display_title,
        "venue": clean(venue or src.get("venue","")),
        "address": clean(address),
        "price": price,
        "price_text": clean(price_text),
        "registration": registration,
        "categories": categories or [],
        "description": clean(description),
        "url": url,
        "source": src["name"],
        "checked_at": "",
        "review_reason": reason,
        "discovered_at": datetime.now(timezone.utc).date().isoformat()
    }

def flatten_jsonld(x):
    if isinstance(x, list):
        for i in x:
            yield from flatten_jsonld(i)
    elif isinstance(x, dict):
        typ = x.get("@type")
        types=typ if isinstance(typ,list) else [typ]
        if any(str(t or "").split("/")[-1].endswith("Event") for t in types):
            yield x
        # Official calendar pages often wrap Event objects in ItemList.
        for key in ("@graph","itemListElement","item","mainEntity"):
            if key in x:
                yield from flatten_jsonld(x[key])

def extract_jsonld(html, src):
    out = []
    for raw in re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', html, re.I|re.S):
        try:
            data = json.loads(raw.strip())
        except Exception:
            continue
        for ev in flatten_jsonld(data):
            dt = str(ev.get("startDate",""))[:10]
            title = clean(ev.get("name"))
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", dt) or not title:
                continue
            loc = ev.get("location") or {}
            if isinstance(loc, list):
                loc = loc[0] if loc else {}
            address = loc.get("address","") if isinstance(loc, dict) else ""
            if isinstance(address, dict):
                address = ", ".join(clean(address.get(k,"")) for k in ("streetAddress","addressLocality") if address.get(k))
            offers = ev.get("offers") or {}
            if isinstance(offers, list):
                offers = offers[0] if offers else {}
            price = None
            try:
                if isinstance(offers, dict) and offers.get("price") not in (None,""):
                    price = float(offers["price"])
                    if price.is_integer(): price = int(price)
            except Exception:
                pass
            url = urljoin(src["url"], ev.get("url") or src["url"])
            typ=ev.get("@type")
            types=typ if isinstance(typ,list) else [typ]
            is_exhibition=(src.get("kind")=="exhibition" or any(str(t).endswith("ExhibitionEvent") for t in types)
                           or bool(re.match(r"^(?:выставка|выставочный проект)\b",title,re.I)))
            if str(ev.get("eventStatus","")).endswith(("EventCancelled","EventPostponed")):
                continue
            if isinstance(loc,dict) and str(loc.get("@type","")).endswith("VirtualLocation"):
                continue
            record=make_event(
                src, dt, "" if is_exhibition else parse_time(ev.get("startDate","")), title, url,
                clean(ev.get("description")),
                clean(loc.get("name")) if isinstance(loc,dict) else src.get("venue",""),
                clean(address), price,
                categories=["выставка"] if is_exhibition else ([event_category(title)] if event_category(title) else [])
            )
            if is_exhibition:
                record["kind"]="exhibition"
                end=str(ev.get("endDate",""))[:10]
                if re.fullmatch(r"\d{4}-\d{2}-\d{2}",end) and end>=dt:
                    record["start_date"]=dt
                    record["end_date"]=end
            out.append(record)
    return out

def nearest_dated_block(anchor, require_year=True, limit=2400):
    node = anchor
    for _ in range(8):
        node = getattr(node, "parent", None)
        if node is None:
            break
        txt = clean(node.get_text(" ", strip=True))
        if len(txt) > limit:
            break
        dt = parse_date(txt, require_year=require_year)
        if dt:
            return node, txt, dt
    return None, "", None

def event_category(text):
    low = clean(text).lower()
    for typ in EVENT_TYPES:
        if typ in low:
            return typ
    return ""

def normalize_anchor_title(a, block_text=""):
    title = clean(a.get_text(" ", strip=True))
    heading = a.find(["h1","h2","h3","h4","h5"])
    if heading:
        title = clean(heading.get_text(" ", strip=True))
    if not title:
        return ""
    # Whole-card links sometimes contain date/metadata. Trim obvious metadata.
    title = re.sub(r"^\.?\d{1,2}[./]\d{1,2}[./]\d{2,4}[,\s]*\d{0,2}:?\d{0,2}\s*", "", title)
    title = re.sub(r"^\d{1,2}\s+[а-яё]{3,10}\s+20\d{2}\s*", "", title, flags=re.I)
    # Remove a trailing category if the card places it after the title.
    for typ in sorted(EVENT_TYPES, key=len, reverse=True):
        title = re.sub(rf"\s+{re.escape(typ)}\s*$", "", title, flags=re.I)
    return clean(title)

def extract_split_program_events(dsoup, src, full, page_text, page_year):
    marker=None
    heading=clean(src.get("program_heading") or "ПРОГРАММА МЕРОПРИЯТИЙ").lower()
    for h in dsoup.find_all(["h2","h3"]):
        if heading in clean(h.get_text(" ",strip=True)).lower():
            marker=h
            break
    if not marker:
        return []

    out=[]
    for h in marker.find_all_next(["h2","h3"]):
        title=clean(h.get_text(" ",strip=True))
        low=title.lower()
        if low in {"программа мероприятий","связанные события"}:
            if low=="связанные события":
                break
            continue
        if len(title)<8:
            continue

        prev=[]
        node=h
        for _ in range(18):
            node=node.previous_element
            if node is None or node is marker:
                break
            if isinstance(node,str):
                t=clean(node)
                if t:
                    prev.append(t)
                    probe=clean(" ".join(reversed(prev)))
                    dt=parse_date(probe,require_year=False,default_year=page_year)
                    if dt:
                        tm=parse_time(probe)
                        break
        else:
            dt=None; tm=None
        if not dt:
            probe=clean(" ".join(reversed(prev)))
            dt=parse_date(probe,require_year=False,default_year=page_year)
            tm=parse_time(probe)
        if not dt or dt < date.today():
            continue

        parts=[]
        for sib in h.find_all_next():
            if sib is h:
                continue
            if getattr(sib,"name",None) in ("h2","h3"):
                break
            if getattr(sib,"name",None)=="p":
                t=clean(sib.get_text(" ",strip=True))
                if len(t)>=35:
                    parts.append(t)
                    if len(parts)>=2:
                        break
        desc=clean(" ".join(parts))
        price,price_text=parse_price(page_text)
        reg=bool(re.search(r"регистрац|зарегистр|купить билет",page_text,re.I)) or None
        cat=event_category(title+" "+desc)
        ev=make_event(src,dt.isoformat(),tm,title,full,desc,
                      price=price,price_text=price_text,registration=reg,
                      categories=[cat] if cat else [])
        out.append(ev)
    return out

def extract_tretyakov_description(soup):
    """Read description tab, including content serialized for client rendering."""
    def tidy(text):
        text = re.sub(r"«\s+", "«", text)
        text = re.sub(r"\s+»", "»", text)
        return re.sub(r"\s+([.,;:])", r"\1", text)
    parts = []
    for script in soup.find_all("script"):
        payload = script.string or script.get_text()
        match = re.search(r'\bshort_desc\s*:\s*("(?:\\.|[^"\\])*")', payload)
        if not match:
            continue
        try:
            short = json.loads(match.group(1))
        except (ValueError, TypeError):
            continue
        text = clean(BeautifulSoup(short, "html.parser").get_text(" ", strip=True))
        text = re.split(r"Для дополнительной информации\s*:", text, maxsplit=1, flags=re.I)[0].strip()
        if text:
            return tidy(text)
        full = re.search(r'\bdetail_text\s*:\s*\{\s*full\s*:\s*("(?:\\.|[^"\\])*")', payload)
        if full:
            try:
                text = clean(BeautifulSoup(json.loads(full.group(1)), "html.parser").get_text(" ", strip=True))
            except (ValueError, TypeError):
                continue
            text = re.split(r"Продажа билетов|ВНИМАНИЕ!", text, maxsplit=1, flags=re.I)[0].strip()
            if text:
                return tidy(text)
    for selector in (".event-detail__description-col.__left-col", ".event-detail__description-col.__right-col"):
        node = soup.select_one(selector)
        text = clean(node.get_text(" ", strip=True)) if node else ""
        if text:
            parts.append(text)
    return tidy(clean(" ".join(parts)))


def extract_event_links(html, src):
    soup=BeautifulSoup(html,"html.parser")
    out=[]; seen_urls=set(); today=date.today()
    patterns=src.get("href_contains") or ["/events/"]
    exclude_paths=set(src.get("exclude_paths") or [])
    urls=[]
    detail_regex=src.get("detail_path_regex")
    def add_link(href):
        full=urljoin(src["url"],href)
        parsed=urlparse(full)
        if parsed.scheme not in ("http","https") or parsed.path in exclude_paths:
            return
        if detail_regex and (
            parsed.netloc.lower().removeprefix("www.") != urlparse(src["url"]).netloc.lower().removeprefix("www.")
            or not re.fullmatch(detail_regex, parsed.path)):
            return
        if any(p in full for p in patterns) and full not in seen_urls:
            seen_urls.add(full); urls.append(full)
    # Explicit, verified organiser links bootstrap lecture cycles even when
    # their JavaScript calendar does not expose a static link list.
    seed_pages={}
    for seed in src.get("seed_urls",[]):
        add_link(seed)
    if src.get("follow_seed_related"):
        def fetch_seed(seed):
            try:
                return seed,fetch(seed)
            except Exception:
                return seed,None
        with ThreadPoolExecutor(max_workers=4) as pool:
            pages=list(pool.map(fetch_seed,src.get("seed_urls",[])[:12]))
        for seed,raw in pages:
            try:
                if raw is None:
                    continue
                seed_pages[seed]=raw
                related=BeautifulSoup(raw,"html.parser")
                for a in related.find_all("a",href=True):
                    add_link(a["href"])
                decoded=html_lib.unescape(raw).replace(r"\/","/")
                for match in re.finditer(r"""["']((?:https?://[^/"'\s]+)?/events/o/[^"'\s<>]+)["']""",decoded):
                    add_link(match.group(1))
            except Exception as exc:
                print(f"WARN {src['name']} lecture cycle {seed}: {exc}",file=sys.stderr)
    for a in soup.find_all("a",href=True):
        if src.get("art_listing_card"):
            label=clean(a.get_text(" ",strip=True)).lower()
            if "искусств" not in label or "москва" not in label:
                continue
        if src.get("talk_listing_card") and not re.search(r"лекци|встреч|дискусси|презентаци|бесед",clean(a.get_text(" ",strip=True)),re.I):
            continue
        add_link(a.get("href",""))
    if src.get("embedded_detail_links") and detail_regex:
        # Some official listings render cards in JavaScript but include their
        # detail paths as literal strings in the initial document. Only accept
        # configured same-origin detail paths; never construct guessed URLs.
        decoded=html_lib.unescape(html).replace(r"\/","/")
        for match in re.finditer(r"""["']((?:https?://[^/"'\s]+)?/[^"'\s<>]+)["']""",decoded):
            add_link(match.group(1))

    if src.get("listing_pages"):
        for page in range(2,int(src["listing_pages"])+1):
            page_url=src["url"]+("&" if "?" in src["url"] else "?")+f"{src.get('page_param','PAGEN_1')}={page}"
            try:
                more=BeautifulSoup(fetch(page_url),"html.parser")
            except Exception: continue
            for a in more.find_all("a",href=True):
                if src.get("art_listing_card"):
                    label=clean(a.get_text(" ",strip=True)).lower()
                    if "искусств" not in label or "москва" not in label:
                        continue
                if src.get("talk_listing_card") and not re.search(r"лекци|встреч|дискусси|презентаци|бесед",clean(a.get_text(" ",strip=True)),re.I):
                    continue
                add_link(a["href"])
    max_pages=int(src.get("max_detail_pages",60))
    if not urls:
        print(f"EMPTY_LINKS {src['name']}: matching_links=0 total_anchors={len(soup.find_all('a',href=True))} patterns={patterns} url={src['url']}",file=sys.stderr)
    urls=urls[:max_pages]

    def parse_detail(full):
        try:
            detail=seed_pages.get(full) or fetch(full)
        except Exception:
            return None
        dsoup=BeautifulSoup(detail,"html.parser")
        dtext=clean((dsoup.body or dsoup).get_text(" ",strip=True))
        if "manege.spb.ru" in urlparse(full).netloc.lower():
            # The site-wide opening-hours date is today's date, not an
            # event date. Related-event cards and credits are also unrelated.
            heading = dsoup.select_one(".recommendations__title")
            articles = dsoup.select("article.text__section__content")
            if not heading or not articles:
                return None
            scoped = BeautifulSoup("<div></div>", "html.parser")
            root = scoped.div
            root.append(BeautifulSoup(str(heading), "html.parser"))
            for article in articles:
                root.append(BeautifulSoup(str(article), "html.parser"))
            dsoup = scoped
            dtext = clean(dsoup.get_text(" ", strip=True))
        if src.get("split_programs"):
            page_date=parse_date(dtext,require_year=True)
            split=extract_split_program_events(dsoup,src,full,dtext,(page_date or today).year)
            if split:
                return split
        start_dt=end_dt=None
        path_low=urlparse(full).path.lower()
        host=urlparse(full).netloc.lower()
        is_az=("museum-az.com" in host)
        is_winzavod=("winzavod.ru" in host)
        is_exhibition=(src.get("kind")=="exhibition" or "/exhibitions/" in path_low or "/exhibition/" in path_low)

        title=""
        if "mispxx-xxi.ru" in host:
            heading=dsoup.select_one(".list__news-h1")
            if heading: title=clean(heading.get_text(" ",strip=True))
            article=dsoup.select_one(".list__news-event")
            if article: dtext=clean(article.get_text(" ",strip=True))
        if "rgub.ru" in host:
            heading=dsoup.select_one(".articleheader")
            article=dsoup.select_one(".articletext")
            if heading:
                title=clean(heading.get_text(" ",strip=True))
            if article:
                dtext=clean(article.get_text(" ",strip=True))
        # AZ and Hermitage pages can put generic internal headings such as
        # "О событии" before the actual event title. OpenGraph is more reliable.
        if is_az or "hermitagemuseum.org" in host:
            meta=dsoup.find("meta",attrs={"property":"og:title"}) or dsoup.find("meta",attrs={"name":"twitter:title"})
            candidate=clean(meta.get("content","")) if meta else ""
            if is_az:
                candidate=re.sub(r"\s*[|—-]\s*Музей\s*AZ.*$","",candidate,flags=re.I)
            else:
                candidate=re.sub(r"\s*[|—-]\s*(?:Государственный\s+)?Эрмитаж.*$","",candidate,flags=re.I)
            if candidate and candidate.lower() not in SKIP_TITLES:
                title=candidate
        if host.removeprefix("www.")=="pryamaya.ru":
            # The first headings in the DOM are ticket modal FAQs.
            meta=dsoup.find("meta",attrs={"property":"og:title"})
            title=clean(meta.get("content","")) if meta else ""
            if not title and dsoup.title:
                title=clean(dsoup.title.get_text(" ",strip=True))
            title=re.sub(r"\s*[|—-]\s*(?:Лекторий\s*)?«?Прямая речь»?.*$","",title,flags=re.I)
            if not title or re.search(r"скидках и оплате|^лекторий\.?\s*прямая речь",title,re.I):
                return None
        if not title:
            for h in dsoup.find_all("h1")+dsoup.find_all(["h2","h3"]):
                t=clean(h.get_text(" ",strip=True))
                if len(t)>=8 and not t.startswith("#") and t.lower() not in SKIP_TITLES and t.lower() not in EVENT_TYPES:
                    title=t; break
        if not title:
            meta=dsoup.find("meta",attrs={"property":"og:title"}) or dsoup.find("meta",attrs={"name":"twitter:title"})
            candidate=clean(meta.get("content","")) if meta else ""
            if candidate and candidate.lower() not in SKIP_TITLES:
                title=candidate
        if not title and dsoup.title:
            candidate=clean(dsoup.title.get_text(" ",strip=True))
            candidate=re.sub(r"\s*[|—-]\s*Музей.*$","",candidate,flags=re.I)
            if candidate and candidate.lower() not in SKIP_TITLES:
                title=candidate
        if not title:
            return None

        schedule_node=dsoup.select_one(".event-detail__info-date") if "tretyakov" in host else None
        schedule_text=clean(schedule_node.get_text(" ",strip=True)) if schedule_node else ""
        context=event_context(dtext,title,6000 if "mispxx-xxi.ru" in host else 2200)
        title_pos=dtext.lower().find(title.lower())
        title_neighborhood=dtext[max(0,title_pos-500):title_pos+len(title)+400] if title_pos>=0 else ""
        heading_prefix=dtext[max(0,title_pos-100):title_pos] if title_pos>=0 else ""
        explicit_exhibition=bool(re.match(r"^(?:выставка|выставочный проект)\b",title,re.I))
        if "mtmuseum.ru" in host:
            explicit_exhibition=explicit_exhibition or bool(re.search(r"\bВыставки\s*$",heading_prefix,re.I))
        if src.get("require_exhibition_marker") and not explicit_exhibition:
            return None
        if src.get("mixed_exhibitions") and explicit_exhibition:
            is_exhibition=True
        if "rosphoto.org" in host and re.search(r"(?:персональн\\w*|представ\\w*).{0,80}выставк", context, re.I):
            is_exhibition = True
        if "manege.spb.ru" in host:
            heading = dsoup.select_one(".recommendations__title")
            heading_text = clean(heading.get_text(" ", strip=True)) if heading else ""
            is_exhibition = bool(re.match(r"^(?:Выставочный проект|Выставка|Арт.?инсталляция)", title, re.I))
            start_dt,end_dt = parse_ru_date_range(heading_text, today.year)
            dt = start_dt or parse_date(context, require_year=False, default_year=today.year)
            if not is_exhibition:
                body = " ".join(a.get_text(" ", strip=True) for a in dsoup.select("article.text__section__content"))
                dt = parse_date(body, require_year=False, default_year=today.year)
                end_dt = None
        elif is_winzavod:
            start_dt,end_dt=parse_ru_date_range(context,today.year)
            if not start_dt:
                start_dt,end_dt=parse_exhibition_range(context)
            dt=start_dt or parse_date(context,require_year=False,default_year=today.year)
        elif is_az:
            start_dt,end_dt=parse_ru_date_range(context,today.year)
            dt=start_dt or parse_date(context,require_year=False,default_year=today.year)
        elif "mispxx-xxi.ru" in host and not is_exhibition:
            date_node=dsoup.select_one(".list__news-date")
            dt=parse_date(date_node.get_text(" ",strip=True),require_year=False,default_year=today.year) if date_node else None
        elif is_exhibition:
            # Prefer the date next to the exhibition heading, not a date
            # in the global header, footer or related-events carousel.
            start_dt,end_dt=parse_exhibition_range(schedule_text or title_neighborhood)
            if not start_dt:
                start_dt,end_dt=parse_exhibition_range(dtext)
            dt=start_dt or parse_date(schedule_text or title_neighborhood,require_year=True) or parse_date(dtext,require_year=True)
        elif "svetlovka.ru" in host:
            # The library publishes an explicit full date in the event page,
            # and the day/month/time adjacent to the heading.
            dt=parse_date(context,require_year=True) or parse_date(dtext,require_year=True)
            schedule_text=title_neighborhood
        elif host.removeprefix("www.")=="pryamaya.ru":
            matched=re.search(r"_(\d{2})_(\d{2})_(20\d{2}|\d{2})/?$",path_low)
            if not matched:
                return None
            try:
                y=int(matched.group(3))
                dt=date(y+2000 if y<100 else y,int(matched.group(2)),int(matched.group(1)))
            except ValueError:
                return None
            # Require Moscow venue metadata next to the explicit session date
            # (the same detail page can also sell an online recording).
            month_names="|".join(re.escape(k) for k,v in MONTHS.items() if v==dt.month)
            m=re.search(rf"(?<!\d)0?{dt.day}\s+(?:{month_names})(?:\s+20\d{{2}})?\s*,?\s*([01]?\d|2[0-3]):([0-5]\d)",dtext,re.I)
            if not m or "москва" not in dtext[m.start():m.end()+300].lower():
                return None
            schedule_text=dtext[m.start():m.end()+130]
        elif host.removeprefix("www.")=="openklub.ru":
            schedule=next((x for x in dsoup.find_all(["h4","h5","time"]) if parse_date(x.get_text(" ",strip=True),require_year=True)),None)
            if not schedule:
                return None
            schedule_text=clean(schedule.get_text(" ",strip=True))
            dt=parse_date(schedule_text,require_year=True)
        elif host.removeprefix("www.")=="iskusstvo.org":
            # Official current programme details show date and time before H1.
            heading=dsoup.find("h1")
            if not heading or title_pos<0:
                return None
            schedule_text=dtext[max(0,title_pos-350):title_pos]
            month_pat="|".join(sorted(MONTHS,key=len,reverse=True))
            sessions=list(re.finditer(rf"(?<!\d)(\d{{1,2}}\s+(?:{month_pat})(?:\s+20\d{{2}})?)\s+в\s+([01]?\d|2[0-3]):([0-5]\d)",schedule_text,re.I))
            if not sessions:
                return None
            eligible_sessions=[]
            for m in sessions:
                session_date=parse_listing_date(m.group(1),today)
                if session_date and today<=session_date<=today+timedelta(days=45):
                    eligible_sessions.append((session_date,f"{int(m.group(2)):02d}:{m.group(3)}"))
            if not eligible_sessions:
                return None
            dt=eligible_sessions[0][0]
        elif "nekrasovka.ru" in host and re.fullmatch(r"/afisha/\d{2}-\d{2}-20\d{2}/\d+/?",path_low):
            # The new official detail URLs encode the session date.
            try:
                dt=datetime.strptime(path_low.split("/")[2],"%d-%m-%Y").date()
            except ValueError:
                return None
            # The day/month and start time precede the H1 on the detail page.
            schedule_text=title_neighborhood
        elif host.removeprefix("www.")=="rsl.ru":
            dt=parse_date(title_neighborhood,require_year=True)
            schedule_text=title_neighborhood
        elif "rusmuseum.ru" in host and path_low.startswith("/lectures/"):
            # Official lecture pages show the dated session next to the heading.
            heading=dsoup.find("h1")
            scoped=clean(heading.parent.get_text(" ",strip=True))[:1500] if heading and heading.parent else ""
            dt=parse_date(scoped,require_year=True) or parse_date(context,require_year=True) or parse_date(dtext,require_year=True)
            is_exhibition=False
        elif "brodsky.online" in host:
            # The museum publishes event dates as "15.10, чт • 19:30" without a year.
            # Read the event heading/date block, not unrelated dates in the footer.
            heading=dsoup.find("h1")
            scoped=clean(heading.parent.get_text(" ",strip=True))[:550] if heading and heading.parent else context[:550]
            dt=parse_listing_date(scoped,today)
            if not dt:
                dt=parse_listing_date(context[:500],today)
        else:
            dt=parse_date(schedule_text,require_year=True) if "tretyakov" in host else parse_date(dtext,require_year=True)

        if not dt:
            return None
        if end_dt:
            if end_dt<today:
                return None
        elif not is_exhibition and dt<today:
            return None
        elif is_exhibition and dt<today-timedelta(days=365):
            return None

        tm=parse_event_page_time(schedule_text or context,host)
        if "nekrasovka.ru" in host and schedule_text:
            month_pat="|".join(sorted(MONTHS,key=len,reverse=True))
            m=re.search(rf"(?<!\d){dt.day:02d}\s+(?:{month_pat})\s*(?:[а-яё]+\s+)?([01]?\d|2[0-3]):([0-5]\d)",schedule_text,re.I)
            if not m:
                m=re.search(rf"(?<!\d){dt.day}\s+(?:{month_pat})\s*(?:[а-яё]+\s+)?([01]?\d|2[0-3]):([0-5]\d)",schedule_text,re.I)
            tm=f"{int(m.group(1)):02d}:{m.group(2)}" if m else tm
        if host.removeprefix("www.")=="rsl.ru" and schedule_text:
            m=re.search(r"\b20\d{2}\s*[•·]\s*([01]?\d|2[0-3]):([0-5]\d)",schedule_text)
            if m:
                tm=f"{int(m.group(1)):02d}:{m.group(2)}"
        if host.removeprefix("www.")=="iskusstvo.org":
            tm=eligible_sessions[0][1]
        if "svetlovka.ru" in host or host.removeprefix("www.") in ("pryamaya.ru","openklub.ru"):
            if not tm or host.removeprefix("www.") in ("pryamaya.ru","openklub.ru"):
                tm=parse_time(schedule_text)
            if tm=="00:00":
                tm=""
        if is_exhibition:
            tm=""
        scoped_details=is_az or is_winzavod or "nekrasovka.ru" in host or host.removeprefix("www.")=="rsl.ru"
        price,price_text=parse_price(context[:1600] if scoped_details else dtext)
        reg=bool(re.search(r"регистрац|зарегистр|купить билет",context[:1800] if scoped_details else dtext,re.I)) or None
        cat=event_category(title) or event_category(context[:1800])
        if "rusmuseum.ru" in host and path_low.startswith("/lectures/") or ("tretyakov" in host and "/events/o/lektsiya-" in path_low):
            cat="лекция"
        if host.removeprefix("www.")=="pryamaya.ru":
            cat="лекция"
        if host.removeprefix("www.")=="openklub.ru" and ("творческий вечер" in title.lower() or "встреча" in title.lower()):
            cat="встреча"
        desc=""
        # Russian Museum exhibition pages have a reliable "О выставке" section.
        # Prefer it over generic paragraph scraping, which otherwise reaches the legal footer.
        if "rusmuseum.ru" in urlparse(full).netloc.lower() and is_exhibition:
            about=None
            for h in dsoup.find_all(["h2","h3"]):
                if clean(h.get_text(" ",strip=True)).lower()=="о выставке":
                    about=h
                    break
            if about:
                parts=[]
                for node in about.find_all_next():
                    if node is about:
                        continue
                    if getattr(node,"name",None) in ("h2","h3"):
                        break
                    if getattr(node,"name",None)=="p":
                        t=clean(node.get_text(" ",strip=True))
                        if len(t)>=40 and t.lower()!="читать далее":
                            parts.append(t)
                            if len(parts)>=2 or len(" ".join(parts))>=420:
                                break
                if parts:
                    desc=clean(" ".join(parts))
        if "rgub.ru" in host:
            article = dsoup.select_one(".articletext")
            if article:
                desc = clean(article.get_text(" ", strip=True))
        if "tretyakovgallery.ru" in host:
            desc = extract_tretyakov_description(dsoup)
        hard_boilerplate=(
            "сегодня выставки и галереи закрыты",
            "сегодня выставки, галереи, магазины и кафе работают",
            "магазины и кафе работают в обычном режиме",
            "режим работы", "cookie", "пользовательским соглашением"
        )

        if is_winzavod:
            # The site repeats global opening-hours/navigation text before the
            # actual exhibition copy. Anchor on a heading equal to the title
            # and take the first substantive paragraphs after it.
            anchor=None
            for h in dsoup.find_all(["h1","h2","h3","h4"]):
                if clean(h.get_text(" ",strip=True)).lower()==title.lower():
                    anchor=h
                    break
            if anchor:
                win_parts=[]
                for node in anchor.find_all_next():
                    if getattr(node,"name",None) in ("h1","h2") and node is not anchor:
                        label=clean(node.get_text(" ",strip=True)).lower()
                        if label in ("похожие события","информационные партнеры галереи"):
                            break
                    if getattr(node,"name",None)=="p":
                        t=clean(node.get_text(" ",strip=True))
                        low=t.lower()
                        if len(t)<45:
                            continue
                        if any(x in low for x in hard_boilerplate):
                            continue
                        if "бесплатно"==low or "купить билет" in low:
                            continue
                        win_parts.append(t)
                        if len(" ".join(win_parts))>=420 or len(win_parts)>=2:
                            break
                if win_parts:
                    desc=clean(" ".join(win_parts))
        start_node=dsoup.find("h1") or dsoup.find("h2") or dsoup
        parts=[]
        if not desc and not any(site in host for site in ("tretyakovgallery.ru", "rgub.ru")):
            paragraph_nodes=start_node.find_all_next("p")
        else:
            paragraph_nodes=[]
        for p in paragraph_nodes:
            t=clean(p.get_text(" ",strip=True))
            t=re.sub(r"(?:Доступно по Пушкинской карте\s*Узнать больше\s*)+","",t,flags=re.I)
            t=re.sub(r"\bУзнать больше\b","",t,flags=re.I)
            t=clean(t)
            low=t.lower()
            if len(t)<55:
                continue
            if any(x in low for x in hard_boilerplate):
                continue
            if title.lower() in low and len(t)<len(title)+80:
                continue
            parts.append(t)
            if len(" ".join(parts))>=650 or len(parts)>=3:
                break
        if parts:
            desc=clean(" ".join(parts))
            desc=re.sub(r"(?:Доступно по Пушкинской карте\s*Узнать больше\s*)+","",desc,flags=re.I)
            # Keep exhibition copy concise: up to 3 complete sentences / about 360 chars.
            sentences=re.split(r"(?<=[.!?])\s+",desc)
            picked=[]
            total=0
            for sent in sentences:
                sent=clean(sent)
                if len(sent)<25:
                    continue
                if total+len(sent)>380 and picked:
                    break
                picked.append(sent)
                total+=len(sent)+1
                if len(picked)>=3:
                    break
            if picked:
                desc=" ".join(picked)
            elif len(desc)>380:
                desc=desc[:377].rsplit(" ",1)[0]+"..."
        ev=make_event(src,dt.isoformat(),tm,title,full,desc,
                      price=price,price_text=price_text,registration=reg,
                      categories=[cat] if cat else [])
        if start_dt:
            ev["start_date"]=start_dt.isoformat()
        if end_dt:
            ev["end_date"]=end_dt.isoformat()
        if is_exhibition:
            ev["kind"]="exhibition"
            ev["categories"]=[c for c in ev.get("categories",[]) if c not in ("лекция","концерт","встреча","событие","программа")]
            if "выставка" not in ev["categories"]:
                ev["categories"].append("выставка")
            if start_dt: ev["start_date"]=start_dt.isoformat()
            if end_dt: ev["end_date"]=end_dt.isoformat()
        if host.removeprefix("www.")=="iskusstvo.org" and len(eligible_sessions)>1:
            return [dict(ev,id=stable_id(src["city"],d.isoformat(),title+" "+clock),date=d.isoformat(),time=clock) for d,clock in eligible_sessions]
        return ev

    workers=max(1,min(int(src.get("detail_workers",8)),12))
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures={pool.submit(parse_detail,full):full for full in urls}
        for future in as_completed(futures):
            try:
                ev=future.result()
            except Exception as e:
                print(f"WARN {src['name']} detail {futures[future]}: {e}",file=sys.stderr)
                continue
            if ev:
                if isinstance(ev,list):
                    out.extend(ev)
                else:
                    out.append(ev)
    return out

def extract_single_event_page(html, src):
    soup=BeautifulSoup(html,"html.parser")
    text=clean(soup.get_text(" ",strip=True))
    today=date.today()
    dt=parse_date(text,require_year=False,default_year=today.year)
    if not dt:
        return []
    if dt < today - timedelta(days=60):
        return []
    if dt < today:
        return []

    title=""
    h=soup.find("h1") or soup.find("h2")
    if h:
        title=clean(h.get_text(" ",strip=True))
    if not title:
        meta=soup.find("meta",attrs={"property":"og:title"}) or soup.find("meta",attrs={"name":"twitter:title"})
        if meta:
            title=clean(meta.get("content",""))
    if not title:
        return []

    tm=parse_event_page_time(text[:2200],urlparse(src["url"]).netloc.lower())
    price,price_text=parse_price(text[:2600])
    reg=bool(re.search(r"регистрац|зарегистр",text,re.I)) or None
    venue=src.get("venue","")
    address=""
    am=re.search(r"(?:адрес|место)\s*[:—–-]?\s*([^.!?]{6,180})",text,re.I)
    if am:
        address=clean(am.group(1))
    cat=event_category(title+" "+text[:1200])
    desc=""
    for p in soup.find_all("p"):
        t=clean(p.get_text(" ",strip=True))
        if len(t)>=70 and title.lower() not in t.lower():
            desc=t
            break
    ev=make_event(
        src,dt.isoformat(),tm,title,src["url"],desc,
        venue=venue,address=address,price=price,price_text=price_text,
        registration=reg,categories=[cat] if cat else [],
        status="check",reason="standalone_primary_event_page"
    )
    return [ev]

def extract_hse(html, src):
    soup = BeautifulSoup(html, "html.parser")
    out, seen = [], set()
    today = date.today()
    for a in soup.find_all("a", href=True):
        title = clean(a.get_text(" ", strip=True))
        if len(title) < 8 or title.lower() in SKIP_TITLES:
            continue
        block, txt, dt = nearest_dated_block(a, require_year=True)
        if not dt or dt < today:
            continue
        full = urljoin(src["url"], a.get("href",""))
        key=(dt.isoformat(),full,title)
        if key in seen:
            continue
        seen.add(key)
        price, price_text = parse_price(txt)
        reg = bool(re.search(r"регистрац",txt,re.I)) or None
        desc = txt.replace(title,"",1).strip()
        if len(desc)>650: desc=desc[:647].rstrip()+"..."
        out.append(make_event(src,dt.isoformat(),parse_event_page_time(txt,urlparse(full).netloc.lower()),title,full,desc,
                              price=price,price_text=price_text,registration=reg))
    return out

def extract_rusimp(html, src):
    soup = BeautifulSoup(html, "html.parser")
    out, seen = [], set()
    today = date.today()
    for h in soup.find_all(["h2","h3","h4"]):
        title = clean(h.get_text(" ",strip=True))
        if len(title)<6:
            continue
        node=h; block=None; txt=""
        for _ in range(6):
            node=getattr(node,"parent",None)
            if node is None: break
            txt=clean(node.get_text(" ",strip=True))
            if len(txt)>2200: break
            if parse_date(txt,require_year=False,default_year=today.year):
                block=node; break
        if block is None:
            continue
        explicit_year=bool(re.search(r"\b20\d{2}\b",txt))
        dt=parse_date(txt,require_year=False,default_year=today.year)
        if not dt or dt<today:
            continue
        links=[urljoin(src["url"],a.get("href")) for a in block.find_all("a",href=True)
               if "/events/" in urljoin(src["url"],a.get("href"))]
        if not links:
            continue
        full=links[0]
        key=(dt.isoformat(),full,title)
        if key in seen:
            continue
        seen.add(key)
        price,price_text=parse_price(txt)
        status="new" if explicit_year else "check"
        reason="" if explicit_year else "year_not_explicit_on_primary_listing"
        out.append(make_event(src,dt.isoformat(),parse_event_page_time(txt,urlparse(full).netloc.lower()),title,full,"",
                              price=price,price_text=price_text,
                              registration=bool(re.search(r"регистрац",txt,re.I)) or None,
                              status=status,reason=reason))
    return out

def extract_telegram_digest(html, src):
    soup=BeautifulSoup(html,"html.parser")
    out=[]; seen=set(); today=date.today()
    for msg in soup.select(".tgme_widget_message"):
        text_node=msg.select_one(".tgme_widget_message_text")
        if not text_node:
            continue
        raw=text_node.get_text("\n",strip=True)
        if "Дайджест событий" not in raw:
            continue
        post=msg.get("data-post","")
        post_url=f"https://t.me/{post}" if post else src["url"]
        current_date=None
        for line in [clean(x) for x in raw.split("\n") if clean(x)]:
            dm=re.match(r"^[➖\-–—]?\s*(\d{1,2})\s+([а-яё]+)",line,re.I)
            if dm:
                month=MONTHS.get(dm.group(2).lower().replace("ё","е"))
                if month:
                    year=today.year
                    try:
                        current_date=date(year,month,int(dm.group(1)))
                        if current_date < today - timedelta(days=60):
                            current_date=None
                    except ValueError:
                        current_date=None
                continue
            if not current_date or current_date < today:
                continue
            em=re.match(r"^(\d{1,2}:\d{2})(?:\s*[–—-]\s*\d{1,2}:\d{2})?\s+(.+)$",line)
            if not em:
                continue
            tm=em.group(1)
            body=clean(em.group(2))
            venue=src.get("venue","")
            vm=re.search(r"\(([^()]{3,80})\)\s*$",body)
            if vm:
                venue=clean(vm.group(1))
                body=clean(body[:vm.start()])
            title=body
            if len(title)<6:
                continue
            key=(current_date.isoformat(),tm,title.lower(),venue.lower())
            if key in seen:
                continue
            seen.add(key)
            cat=event_category(title)
            ev=make_event(
                src,current_date.isoformat(),tm,title,post_url,"",
                venue=venue,categories=[cat] if cat else [],
                status="check",reason="official_telegram_fallback_needs_primary_event_link"
            )
            out.append(ev)
    return out

def extract_telegram_channel_events(html, src):
    soup=BeautifulSoup(html,"html.parser")
    out=[]; seen=set(); today=date.today()
    for msg in soup.select(".tgme_widget_message"):
        text_node=msg.select_one(".tgme_widget_message_text")
        if not text_node:
            continue
        raw=text_node.get_text("\n",strip=True)
        low=raw.lower()
        strict=bool(src.get("strict_announcement"))
        published=None
        stamp=msg.select_one("time[datetime]")
        if stamp:
            try:
                published=date.fromisoformat(stamp["datetime"][:10])
            except (TypeError,ValueError):
                pass
        if strict:
            # Official news channels also announce holidays, recaps and
            # whole-week digests. Do not equate any mentioned date with an event.
            if not published or published<today-timedelta(days=60):
                continue
            if re.search(r"режим работы|санитарн(?:ый|ые) д(?:ень|ни)|состоял(?:ась|ся|ись)|прошедш|отменен|отменён|не состоится|афиша на неделю|афиша на \d",low):
                continue
            if not re.search(r"лекци|мастер-класс|выставк|вернисаж|воркшоп|презентаци|показ|встреч[аи]",low):
                continue
        if src.get("name")=="Соня Go — события" and ("эрмитаж" in low or "биеннале" in low):
            print("SONYA_GO_RAW_BEGIN", file=sys.stderr)
            print(raw[:12000], file=sys.stderr)
            print("SONYA_GO_RAW_END", file=sys.stderr)
        is_open_call=bool(re.search(
            r"open\s*call|опен[- ]?колл|при[её]м заявок|дедлайн|deadline",low,re.I
        ))
        # The date is a submission deadline for open calls; do not ignore
        # these posts in Sonya's curated events channel.
        if is_open_call:
            marker=re.search(
                r"(?:дедлайн|deadline|при[её]м заявок до|заявки до|подать до)"
                r".{0,80}?(?:\d{1,2}[./]\d{1,2}(?:[./]20\d{2})?|"
                r"\d{1,2}\s+[а-яё]{3,12}(?:\s+20\d{2})?)",
                raw,re.I
            )
            dt=parse_date(marker.group(0),require_year=False,default_year=today.year) if marker else None
            if not dt:
                dt=parse_date(raw,require_year=False,default_year=today.year)
        else:
            dt=parse_listing_date(raw,published or today)
        if not dt:
            continue
        if strict and not today<=dt<=today+timedelta(days=45):
            continue
        if dt < today - timedelta(days=60):
            continue
        if dt < today:
            continue

        post=msg.get("data-post","")
        post_url=f"https://t.me/{post}" if post else src["url"]
        link_candidates=[]
        for a in text_node.find_all("a",href=True):
            full=urljoin(src["url"],a.get("href",""))
            host=urlparse(full).netloc.lower()
            if not host or host in {"t.me","telegram.me"}:
                continue
            label=clean(a.get_text(" ",strip=True))
            path=urlparse(full).path or "/"
            score=0
            low_label=label.lower()
            if "официаль" in low_label and "анонс" in low_label:
                score+=100
            if "регистрац" in low_label:
                score+=90
            if any(x in low_label for x in ("подробнее","событие","лекция","выставка","встреча","паблик-ток")):
                score+=50
            if path not in ("","/"):
                score+=30
            if len(path.strip("/").split("/"))>=2:
                score+=20
            link_candidates.append((score,full,label))
        link_candidates.sort(key=lambda x:(-x[0],x[1]))
        event_url=link_candidates[0][1] if link_candidates else post_url
        if strict:
            # The named organiser's announcement is the authoritative source;
            # arbitrary external links in news posts may describe other cities.
            event_url=post_url

        lines=[clean(x).replace("�","") for x in raw.split("\n") if clean(x)]
        title=""
        editorial_prefixes=(
            "почему интересно","нетворкинг","почему стоит","зачем идти",
            "можно пойти","мой комментарий","комментарий"
        )

        # Sonya Go posts often contain the real event title as a quoted linked
        # phrase followed by "официальный анонс". Prefer that over editorial notes.
        for line in lines:
            m=re.search(r"[«\"]([^»\"]{6,220})[»\"]\s*[—–-]?\s*(?:официальн(?:ый|ая)\s+анонс|анонс|регистрац)",line,re.I)
            if m:
                title=clean(m.group(1))
                break

        if not title:
            for line in lines[:16]:
                l=line.lower()
                if any(l.startswith(p) for p in editorial_prefixes):
                    continue
                if re.fullmatch(r"\d{1,2}:\d{2}",line):
                    continue
                if parse_date(line,require_year=False,default_year=today.year):
                    continue
                if line.startswith(("http://","https://","#","📍","🕒","⏰","📅")):
                    continue
                if re.match(r"^(место|где|когда|дата|время)\s*[:—–-]",l):
                    continue
                if len(line)>=6 and any(t in l for t in EVENT_TYPES):
                    title=line
                    break
        if not title:
            for line in lines[:16]:
                l=line.lower()
                if any(l.startswith(p) for p in editorial_prefixes):
                    continue
                if re.fullmatch(r"\d{1,2}:\d{2}",line):
                    continue
                if parse_date(line,require_year=False,default_year=today.year):
                    continue
                if line.startswith(("http://","https://","#","📍","🕒","⏰","📅")):
                    continue
                if re.match(r"^(место|где|когда|дата|время)\s*[:—–-]",l):
                    continue
                if len(line)>=6:
                    title=line
                    break
        if strict and title:
            # Prefer an actual named programme to advertising prose. When
            # no title can be established, leave the post out of the queue.
            named=re.search(r"(лекция|мастер-класс|выставка|кинопоказ|воркшоп|презентация)\s*[«\"]([^»\"\n]{4,150})[»\"]",raw,re.I)
            if named:
                title=clean(named.group(1).capitalize()+" «"+named.group(2)+"»")
            elif re.match(r"^(?:продолжаем|где\b|как\b|а вы\b|у нас\b|афиша\b|приглашаем\b|дорогие\b|друзья\b|сегодня\b|завтра\b)",title,re.I) or "?" in title or title_looks_like_description(title):
                continue
        if title and title_looks_like_description(title) and event_url not in (post_url,src["url"]):
            resolved=extract_page_title(event_url)
            if resolved:
                title=resolved
        if not title:
            continue

        venue=""
        for line in lines:
            vm=re.match(r"^(?:📍\s*)?(?:место|где)\s*[:—–-]\s*(.+)$",line,re.I)
            if vm:
                venue=clean(vm.group(1)); break
            if line.startswith("📍"):
                venue=clean(line.lstrip("📍 ").strip()); break

        desc_parts=[]
        for line in lines:
            l=line.lower()
            if line==title:
                continue
            if any(l.startswith(p) for p in editorial_prefixes):
                continue
            if "официальный анонс" in l or "можно пойти" in l:
                continue
            if line.startswith(("http://","https://")):
                continue
            if len(line)>=25 and not parse_date(line,require_year=False,default_year=today.year):
                desc_parts.append(line)
            if len(" ".join(desc_parts))>=500:
                break
        desc=clean(" ".join(desc_parts)).replace("�","")[:600]

        price,price_text=parse_price(raw)
        reg=bool(re.search(r"регистрац|зарегистр",raw,re.I)) or None
        cat=event_category(title+" "+raw[:600])
        tm=parse_time(raw)
        key=(dt.isoformat(),tm,title.lower(),event_url)
        if key in seen:
            continue
        seen.add(key)

        ev=make_event(
            src,dt.isoformat(),tm,title,event_url,desc,
            venue=venue,price=price,price_text=price_text,registration=reg,
            categories=[cat] if cat else [],
            status="check",reason="curated_telegram_source"
        )
        ev["kind"]="open_call" if is_open_call else "event"
        # Curated Telegram posts can cover both Moscow and St Petersburg.
        # Do not inherit Moscow blindly from the source configuration.
        city_blob=(raw+" "+venue).lower()
        if any(x in city_blob for x in ("санкт-петербург","петербург","эрмитаж","главного штаба","главный штаб","севкабель","новая голландия")):
            ev["city"]="spb"
        elif any(x in city_blob for x in ("москва","московск")):
            ev["city"]="moscow"
        out.append(ev)
    return out

def extract_rnb(html, src):
    soup=BeautifulSoup(html,"html.parser")
    cards=[]
    for heading in soup.select(".zagl a[href]"):
        card=heading.find_parent(class_="row")
        if not card: continue
        day=card.select_one(".day"); month=card.select_one(".month"); year=card.select_one(".year")
        if not all((day,month,year)): continue
        dt=parse_date(" ".join(x.get_text(" ",strip=True) for x in (day,month,year)),require_year=True)
        if not dt or dt<date.today(): continue
        title=clean(heading.get_text(" ",strip=True))
        raw=clean(card.get_text(" ",strip=True))
        tm=card.select_one(".time")
        price,price_text=parse_price(raw)
        desc=card.select_one(".text_after")
        ev=make_event(src,dt.isoformat(),parse_time(tm.get_text() if tm else ""),title,
                      urljoin(src["url"],heading["href"]),clean(desc.get_text(" ",strip=True)) if desc else "",
                      price=price,price_text=price_text,registration=bool(re.search(r"регистрац",raw,re.I)),
                      categories=[event_category(title)] if event_category(title) else [])
        place=card.select_one(".a_building[data-address]")
        if place: ev["address"]=place["data-address"]
        cards.append(ev)
    if cards: return cards

    lines=[clean(x) for x in soup.get_text("\n",strip=True).split("\n")]
    lines=[x for x in lines if x]
    out=[]; today=date.today(); i=0
    month_pat="|".join(sorted(MONTHS,key=len,reverse=True))
    date_re=re.compile(rf"^(\d{{1,2}})\s+({month_pat})\s+(20\d{{2}})$",re.I)
    while i < len(lines):
        m=date_re.match(lines[i].lower().replace("ё","е"))
        if not m:
            i+=1; continue
        try:
            dt=date(int(m.group(3)),MONTHS[m.group(2)],int(m.group(1)))
        except Exception:
            i+=1; continue
        j=i+1
        block=[]
        while j < len(lines) and not date_re.match(lines[j].lower().replace("ё","е")):
            block.append(lines[j]); j+=1
        i=j
        if dt < today:
            continue
        tm=""
        for x in block[:8]:
            if re.fullmatch(r"\d{1,2}:\d{2}",x):
                tm=x.zfill(5); break
        meaningful=[x for x in block if not re.fullmatch(r"\d{1,2}:\d{2}",x)
                    and not re.fullmatch(r"\d{1,2}\+",x)
                    and x.lower() not in {"понедельник","вторник","среда","четверг","пятница","суббота","воскресенье","image"}]
        title=""
        for x in meaningful[:12]:
            lowx=x.lower()
            if any(k in lowx for k in ("лекция","концерт","встреча","семинар","тренинг","квиз","мастер","х/ф","спектакль","выставк","лекторий")):
                title=x; break
        if not title and meaningful:
            title=meaningful[0]
        if not title or title.lower()=="афиша мероприятий рнб":
            continue
        raw=" ".join(block)
        price,price_text=parse_price(raw)
        reg=bool(re.search(r"регистрац",raw,re.I)) or None
        cat=event_category(title+" "+raw[:500])
        desc=""
        for x in meaningful:
            if x==title: continue
            if len(x)>=35 and not x.lower().startswith(("теги:","справки","вход ")):
                desc=x; break
        out.append(make_event(src,dt.isoformat(),tm,title,src["url"],desc,
                              price=price,price_text=price_text,registration=reg,
                              categories=[cat] if cat else []))
    return out

def extract_zotov(html, src):
    soup=BeautifulSoup(html,"html.parser")
    out=[]; seen=set(); today=date.today()
    category_names=sorted(EVENT_TYPES + ["инклюзивное событие","детям","новинки проката","снова в кино","кино крохам"], key=len, reverse=True)

    def add_one(dt, tm, cat, title, full, raw, end_dt=None):
        if not dt or len(title)<4:
            return
        is_exhibition=(cat=="выставка" or "/exhib" in urlparse(full).path.lower())
        if is_exhibition:
            if end_dt and end_dt < today:
                return
        elif dt < today:
            return
        key=(dt.isoformat(),full,title,tm)
        if key in seen:
            return
        seen.add(key)
        price,price_text=parse_price(raw)
        reg=bool(re.search(r"зарегистр",raw,re.I)) or None
        ev=make_event(src,dt.isoformat(),tm,title,full,"",
                      price=price,price_text=price_text,registration=reg,
                      categories=[cat] if cat else [])
        if is_exhibition:
            ev["kind"]="exhibition"
            ev["start_date"]=dt.isoformat()
            if end_dt:
                ev["end_date"]=end_dt.isoformat()
        out.append(ev)

    for a in soup.find_all("a",href=True):
        raw=clean(a.get_text(" ",strip=True))
        full=urljoin(src["url"],a.get("href",""))
        if not raw or len(raw)<4:
            continue
        if urlparse(full).netloc and not urlparse(full).netloc.endswith("centrezotov.ru"):
            # Ticket links are not event cards.
            continue

        # The newer listing separates the date and title into sibling
        # elements and prepends a status badge. Only use a small card whose
        # event-detail link is unique, never an entire listing container.
        detail_path=urlparse(full).path.rstrip("/")
        if detail_path.startswith("/events/"):
            date_time_pattern=r"(\d{1,2}\.\d{1,2}\.\d{2,4})\s*(?:/\s*)?(\d{1,2}:\d{2})"
            fallback_added=False
            for node in [a, *list(a.parents)[:4]]:
                candidate=clean(node.get_text(" ",strip=True))
                if len(candidate)>700:
                    break
                matches=list(re.finditer(date_time_pattern,candidate))
                detail_links={urlparse(urljoin(src["url"],link.get("href",""))).path.rstrip("/")
                              for link in node.find_all("a",href=True)
                              if urlparse(urljoin(src["url"],link.get("href",""))).path.startswith("/events/")}
                if len(detail_links - {detail_path}) or len(matches)!=1 or re.search(r"\d{2}\.\d{2}\.\d{2,4}\s*(?:и|,|[-–—])",candidate):
                    continue
                m=matches[0]
                tail=candidate[m.end():].strip()
                cat=next((name for name in category_names if tail.lower().startswith(name)),"")
                if not cat:
                    continue
                title=tail[len(cat):].strip()
                title=re.split(r"\s+(?:Купить билет(?:ы)?|Зарегистрироваться|Подробнее)\b",title,1,flags=re.I)[0].strip()
                if len(title)>=4:
                    add_one(parse_date(m.group(1),True),m.group(2),cat,title,full,candidate)
                    fallback_added=True
                    break
            if fallback_added:
                continue

        # Standard cards: 24.09.26 / 19:30 Лекция Название
        m=re.match(r"^(\d{1,2}\.\d{1,2}\.\d{2,4})\s*/\s*(\d{1,2}:\d{2})\s+(.+)$",raw)
        if m:
            dt=parse_date(m.group(1),True)
            rest=m.group(3).strip()
            cat=""
            for name in category_names:
                if rest.lower().startswith(name):
                    cat=name
                    rest=rest[len(name):].strip()
                    break
            add_one(dt,m.group(2),cat,rest,full,raw)
            continue

        # Start-date cards: "с 24.09.26 Новинки проката ..."
        m=re.match(r"^с\s+(\d{1,2}\.\d{1,2}\.\d{2,4})\s+(.+)$",raw,re.I)
        if m:
            dt=parse_date(m.group(1),True)
            rest=m.group(2).strip()
            cat=""
            for name in category_names:
                if rest.lower().startswith(name):
                    cat=name
                    rest=rest[len(name):].strip()
                    break
            add_one(dt,"",cat,rest,full,raw)
            continue

        # Date-range cards: exhibitions/excursions.
        m=re.match(r"^(\d{1,2}\.\d{1,2}\.\d{2,4})\s*[-–—]\s*(\d{1,2}\.\d{1,2}\.\d{2,4})\s+(.+)$",raw)
        if m:
            start_dt=parse_date(m.group(1),True)
            end_dt=parse_date(m.group(2),True)
            if end_dt and end_dt >= today:
                rest=m.group(3).strip()
                cat=""
                for name in category_names:
                    if rest.lower().startswith(name):
                        cat=name
                        rest=rest[len(name):].strip()
                        break
                # Keep the real exhibition/program start date stable. Using
                # "today" here generated a fresh ID every day for long-running
                # exhibitions such as Zotov's "Хлеб".
                event_dt=start_dt or today
                add_one(event_dt,"",cat,rest,full,raw,end_dt=end_dt)
            continue

        # Recurring cards such as 05.09, 12.09, 19.09, 26.09 / 15:00 ...
        m=re.match(r"^((?:\d{1,2}\.\d{1,2}(?:\s*,\s*)?)+)\s*/\s*(\d{1,2}:\d{2})\s+(.+)$",raw)
        if m:
            rest=m.group(3).strip()
            cat=""
            for name in category_names:
                if rest.lower().startswith(name):
                    cat=name
                    rest=rest[len(name):].strip()
                    break
            for dm in re.findall(r"(\d{1,2})\.(\d{1,2})",m.group(1)):
                try:
                    dt=date(today.year,int(dm[1]),int(dm[0]))
                except ValueError:
                    continue
                add_one(dt,m.group(2),cat,rest,full,raw)

    if not out:
        detail_urls=[]
        for a in soup.find_all("a",href=True):
            full=urljoin(src["url"],a["href"])
            p=urlparse(full)
            if p.netloc.endswith("centrezotov.ru") and p.path.rstrip("/").startswith("/events/") and full not in detail_urls:
                detail_urls.append(full)
        def from_detail(full):
            try:
                dsoup=BeautifulSoup(fetch(full),"html.parser")
            except Exception:
                return None
            heading=dsoup.find("h1")
            if not heading:
                return None
            title=clean(heading.get_text(" ",strip=True))
            if title.lower() in SKIP_TITLES or title.lower() in ("события","программа"):
                return None
            # The official event page repeats the date and time close to h1.
            # Do not borrow the date from the related events footer.
            for node in list(heading.parents)[:4]:
                text=clean(node.get_text(" ",strip=True))
                if len(text)>1600:
                    break
                dates=set(re.findall(r"(?<!\d)(\d{1,2}\.\d{1,2}\.\d{2,4})\s*(?:/\s*)?(\d{1,2}:\d{2})",text))
                if len(dates)!=1:
                    continue
                ds,tm=next(iter(dates))
                cat=event_category(text)
                if cat:
                    return parse_date(ds,True),tm,cat,title,full,text
            return None
        with ThreadPoolExecutor(max_workers=8) as pool:
            for value in pool.map(from_detail,detail_urls[:50]):
                if value:
                    add_one(*value)
    return out


def extract_mamm(html, src):
    soup=BeautifulSoup(html,"html.parser")
    out=[]; seen=set(); today=date.today()
    for a in soup.find_all("a",href=True):
        href=a.get("href","")
        if "/events/detail/" not in href:
            continue
        title=clean(a.get_text(" ",strip=True))
        if len(title)<8 or title.lower() in SKIP_TITLES:
            continue
        full=urljoin(src["url"],href)
        if full in seen:
            continue
        seen.add(full)
        try:
            detail=fetch(full)
        except Exception:
            continue
        dsoup=BeautifulSoup(detail,"html.parser")
        dtext=clean(dsoup.get_text(" ",strip=True))
        dt=parse_date(dtext,require_year=True)
        if not dt or dt<today:
            continue
        h=dsoup.find(["h1","h2"])
        if h:
            htitle=clean(h.get_text(" ",strip=True))
            if len(htitle)>=8:
                title=htitle
        tm=parse_event_page_time(dtext[:1600],urlparse(full).netloc.lower())
        price,price_text=parse_price(dtext)
        reg=bool(re.search(r"регистрац|купить билет",dtext,re.I)) or None
        desc=""
        ps=dsoup.find_all("p")
        if ps:
            desc=clean(" ".join(clean(p.get_text(" ",strip=True)) for p in ps[:3]))
            if len(desc)>650:
                desc=desc[:647].rstrip()+"..."
        out.append(make_event(src,dt.isoformat(),tm,title,full,desc,
                              price=price,price_text=price_text,registration=reg))
    return out

def open_call_summary(soup, title, fallback=""):
    text=clean(soup.get_text(" ",strip=True)) if soup else clean(fallback)
    # Ewert pages contain a concise editorial lead between the arrow and "О конкурсе".
    m=re.search(r"↓\s*(.+?)\s+О конкурсе\b",text,re.I)
    if m:
        summary=clean(m.group(1))
        if len(summary)>=60:
            return summary[:520].rstrip()
    # Prefer an actual content paragraph over navigation/breadcrumb text.
    if soup:
        for p in soup.find_all("p"):
            t=clean(p.get_text(" ",strip=True))
            low=t.lower()
            if (len(t)>=80 and title.lower() not in low and
                not any(x in low for x in ("перейти к содержимому","политика конфиденциальности",
                                           "подписаться","все конкурсы","афиша на почту"))):
                return t[:520].rstrip()
        meta=soup.find("meta",attrs={"name":"description"}) or soup.find("meta",attrs={"property":"og:description"})
        if meta:
            t=clean(meta.get("content",""))
            if len(t)>=60:
                return t[:520].rstrip()
    t=clean(fallback)
    return t[:520].rstrip()


def extract_design_mate(html, src):
    soup=BeautifulSoup(html,"html.parser")
    out=[]; seen=set(); today=date.today()

    urls=[]
    for a in soup.find_all("a",href=True):
        full=urljoin(src["url"],a.get("href",""))
        parsed=urlparse(full)
        if "design-mate.ru" not in parsed.netloc.lower():
            continue
        if "/go/" not in parsed.path or parsed.path.rstrip("/") in ("/go","/go/events"):
            continue
        if full in seen:
            continue
        seen.add(full); urls.append(full)

    for full in urls[:180]:
        try:
            detail=fetch(full)
        except Exception as e:
            print(f"WARN Design Mate detail {full}: {e}",file=sys.stderr)
            continue
        dsoup=BeautifulSoup(detail,"html.parser")

        # Design Mate detail pages have the actual event name in H1.
        h1=dsoup.find("h1")
        title=clean(h1.get_text(" ",strip=True)) if h1 else ""
        if not title or title.lower() in SKIP_TITLES or len(title)<4:
            meta=dsoup.find("meta",attrs={"property":"og:title"}) or dsoup.find("meta",attrs={"name":"twitter:title"})
            title=clean(meta.get("content","")) if meta else ""
            title=re.sub(r"\s*[|—-]\s*Пойти\s+design mate.*$","",title,flags=re.I)
        if not title or title.lower() in SKIP_TITLES or len(title)<4:
            continue

        # Design Mate mixes Moscow, regional and international events on one
        # listing. Read location/date only from the local block immediately
        # surrounding this page's H1; the page header itself contains cards
        # from many other cities and previously caused false "Moscow" matches.
        dtext=clean(dsoup.get_text(" ",strip=True))
        prev_parts=[]
        if h1:
            node=h1.previous_element
            total=0
            while node is not None and total < 700:
                if isinstance(node,str):
                    t=clean(node)
                    if t:
                        prev_parts.append(t); total+=len(t)
                node=getattr(node,"previous_element",None)
        before=clean(" ".join(reversed(prev_parts)))
        local_context=clean(before[-700:]+" "+title+" "+event_context(dtext,title,1200))

        if not re.search(r"(^|\s)Москва(?:\s|$)",before[-500:],re.I):
            continue

        start_dt,end_dt=parse_ru_date_range(local_context,today.year)
        if not start_dt:
            start_dt,end_dt=parse_exhibition_range(local_context)
        dt=start_dt or parse_date(local_context,require_year=True)
        if not dt:
            continue
        if end_dt and end_dt < today:
            continue
        if not end_dt and dt < today:
            continue

        tm=parse_event_page_time(local_context,urlparse(full).netloc.lower())
        price,price_text=parse_price(local_context)
        reg=bool(re.search(r"регистрац|зарегистр",local_context,re.I)) or None

        venue=""
        m=re.search(r"Москва\s+(.+?)\s+\d{1,2}\s+[а-яё]+\s+20\d{2}\s*г?\.",before[-700:],re.I)
        if m:
            venue=clean(m.group(1))

        desc=""
        if h1:
            for p in h1.find_all_next("p"):
                t=clean(p.get_text(" ",strip=True))
                if len(t)>=60 and "design mate" not in t.lower():
                    desc=t[:650].rstrip()
                    break

        cat=event_category(title+" "+desc)
        ev=make_event(
            src,dt.isoformat(),tm,title,full,desc,
            venue=venue,price=price,price_text=price_text,registration=reg,
            categories=[cat] if cat else [],status="check",
            reason="discovery_source_needs_primary_verification"
        )
        if end_dt:
            ev["start_date"]=dt.isoformat()
            ev["end_date"]=end_dt.isoformat()
        out.append(ev)
    return out

def extract_open_call_listing(html, src):
    soup=BeautifulSoup(html,"html.parser")
    out=[]; seen=set(); today=date.today()
    patterns=src.get("href_contains") or []
    deadline_words=("deadline","прием заявок до","приём заявок до","прием работ до","приём работ до")
    for a in soup.find_all("a",href=True):
        full=urljoin(src["url"],a.get("href",""))
        if patterns and not any(p in full for p in patterns):
            continue
        node=a; block=None; txt=""
        for _ in range(7):
            node=getattr(node,"parent",None)
            if node is None: break
            txt=clean(node.get_text(" ",strip=True))
            if len(txt)>2600: break
            low=txt.lower()
            if any(w in low for w in deadline_words) and parse_deadline(txt):
                block=node; break
        if block is None:
            continue
        dt=parse_deadline(txt)
        if not dt or dt<today:
            continue

        detail_text=""
        detail_title=""
        primary_url=""
        try:
            detail_html=fetch(full)
            detail_soup=BeautifulSoup(detail_html,"html.parser")
            h=detail_soup.find("h1") or detail_soup.find("h2")
            detail_title=clean(h.get_text(" ",strip=True)) if h else ""
            detail_text=clean(detail_soup.get_text(" ",strip=True))
            if "ewert.ru" in urlparse(full).netloc.lower():
                for link in detail_soup.find_all("a",href=True):
                    label=clean(link.get_text(" ",strip=True)).lower()
                    href=urljoin(full,link.get("href",""))
                    host=urlparse(href).netloc.lower()
                    if ("перейти к конкурсу" in label and host and "ewert.ru" not in host):
                        primary_url=href
                        break
        except Exception as e:
            print(f"WARN open call detail {full}: {e}",file=sys.stderr)

        title=normalize_anchor_title(a)
        if not title or title.lower() in SKIP_TITLES or len(title)<6:
            title=detail_title
            if not title:
                for h in block.find_all(["h2","h3","h4"]):
                    t=clean(h.get_text(" ",strip=True))
                    if t.lower() not in SKIP_TITLES and len(t)>=6:
                        title=t; break
        if not title or title.lower() in SKIP_TITLES or len(title)<6:
            continue

        event_url=primary_url or full
        key=(dt.isoformat(),event_url,title)
        if key in seen: continue
        seen.add(key)

        desc=open_call_summary(detail_soup if detail_text else None,title,txt)
        price,price_text=parse_price(detail_text or txt)
        ev=make_event(
            src,dt.isoformat(),"",title,event_url,desc,
            venue=src.get("venue",""),price=price,price_text=price_text,registration=None,
            categories=["open-call"],status="check",
            reason="discovery_source_needs_primary_verification"
        )
        # Keep the full opportunity page text for validation. CuratorSpace and
        # similar aggregators often put application/selection fees below the
        # short summary, so the fee would otherwise be invisible to the filter.
        ev["audience_text"]=(detail_text or txt)[:12000]
        out.append(ev)
    return out

def extract_ges2(src, days=31):
    out, seen = [], set()
    today = date.today()
    detail_cache={}

    def detail_info(full):
        if full in detail_cache:
            return detail_cache[full]
        info={"title":"","text":"","cat":""}
        try:
            detail_html=fetch(full)
            ds=BeautifulSoup(detail_html,"html.parser")
            h=ds.find("h1") or ds.find("h2")
            info["title"]=clean(h.get_text(" ",strip=True)) if h else ""
            chunks=[]
            if h:
                total=0
                for s in h.find_all_next(string=True):
                    t=clean(s)
                    if not t or t==info["title"]:
                        continue
                    chunks.append(t)
                    total+=len(t)
                    if total>=2500:
                        break
            info["text"]=clean(" ".join(chunks))
            info["cat"]=event_category(info["text"]) or ""
        except Exception as e:
            print(f"WARN {src['name']} detail {full}: {e}",file=sys.stderr)
        detail_cache[full]=info
        return info

    for offset in range(days):
        dt = today + timedelta(days=offset)
        url = src["url"] + ("&" if "?" in src["url"] else "?") + f"date={dt.isoformat()}"
        try:
            html = fetch(url)
        except Exception as e:
            print(f"WARN {src['name']} {dt}: {e}", file=sys.stderr)
            continue
        soup = BeautifulSoup(html,"html.parser")
        bodytxt = clean(soup.get_text(" ",strip=True))
        month_names = [k for k,v in MONTHS.items() if v==dt.month and len(k)>3]
        if str(dt.year) not in bodytxt or not any(re.search(rf"\b{dt.day}\s+{re.escape(m)}\b",bodytxt,re.I) for m in month_names):
            continue

        for a in soup.find_all("a",href=True):
            card_title = normalize_anchor_title(a)
            if len(card_title)<8 or card_title.lower() in SKIP_TITLES:
                continue
            full=urljoin(src["url"],a.get("href",""))
            parsed=urlparse(full)
            if parsed.netloc not in {"ges-2.org","www.ges-2.org"}:
                continue
            if parsed.path in GES2_NON_EVENT_PATHS or "/calendar" in parsed.path or parsed.path in {"/",""}:
                continue

            li=a.find_parent("li")
            txt=clean(li.get_text(" ",strip=True)) if li else card_title
            if len(txt)>1200:
                continue
            if not (event_category(txt) or parse_time(txt)):
                continue

            detail=detail_info(full)
            title=detail["title"] or card_title
            if title.lower() in SKIP_TITLES or title.lower() in GES2_NON_EVENT_TITLES or len(title)<8:
                continue

            cat=detail["cat"] or event_category(txt)
            is_exhibition=bool(re.search(r"тип:\s*(?:выставка|инсталляция)\b",detail["text"],re.I))
            start_dt,end_dt=parse_ru_date_range(detail["text"],today.year) if is_exhibition else (None,None)
            event_date=(start_dt or dt).isoformat()
            key=("exhibition" if is_exhibition else dt.isoformat(),full)
            if key in seen:
                continue
            seen.add(key)

            price,price_text=parse_price(detail["text"] or txt)
            reg=bool(re.search(r"регистрац|зарегистр",detail["text"] or txt,re.I)) or None
            ev=make_event(src,event_date,"" if is_exhibition else parse_time(txt),title,full,"",
                          price=price,price_text=price_text,registration=reg,
                          categories=[cat] if cat else [])
            ev["audience_text"]=(detail["text"] or "")[:2500]
            if is_exhibition:
                ev["kind"]="exhibition"
                ev["categories"]=["выставка"]
                if start_dt: ev["start_date"]=start_dt.isoformat()
                if end_dt: ev["end_date"]=end_dt.isoformat()
            out.append(ev)
    return out

def extract_exhibition_cards(html,src):
    """Read explicit dates and titles from the organisers' ticket/affiche cards.

    These two calendars can contain real exhibition cards whose visible title
    isn't an anchor. Never treat a category page or a permanent collection as
    one dated exhibition; only use a single-card explicit date interval.
    """
    soup=BeautifulSoup(html,"html.parser")
    today=date.today()
    host=urlparse(src["url"]).netloc.lower()
    is_tretyakov="tretyakovgallery.ru" in host
    venues=("Корпус на Кадашёвской набережной","Новая Третьяковка","Инженерный корпус",
            "Музей Виктора Васнецова","Дом-музей В.М. Васнецова","Третьяковская галерея",
            "Музей Транспорта Москвы","ВДНХ","Северный речной вокзал","Южный речной вокзал")
    out=[]; seen=set()
    # Real server-rendered cards split date ranges across child elements,
    # and Tretyakov's title is a nuxt-link rather than a normal anchor.
    cards=soup.select(".event__item" if is_tretyakov else "article.affiche-card")
    if cards:
        for card in cards:
            if not is_tretyakov and not any(clean(x).lower()=="выставки" for x in card.stripped_strings):
                continue
            h=card.select_one(".event__title, .affiche-card__title, [class*='card__title'], h2, h3, h4")
            title=clean(h.get_text(" ",strip=True)) if h else ""
            if not title or len(title)>180 or title.lower() in ("выставки","постоянная экспозиция","афиша"):
                continue
            dates=card.select("[class*='date'], [class*='period'], time")
            start=end=None
            for el in dates+[card]:
                start,end=parse_exhibition_range(el.get_text(" ",strip=True))
                if start and end:
                    break
            if not start or not end or end<today or start>today+timedelta(days=90):
                continue
            detail_url=""
            for link in card.find_all("a",href=True):
                full=urljoin(src["url"],link["href"])
                p=urlparse(full)
                target=p.netloc.lower().removeprefix("www.")
                if is_tretyakov and target=="tretyakovgallery.ru" and re.fullmatch(r"/exhibitions/o/[^/]+/?",p.path):
                    detail_url=full
                    break
                if not is_tretyakov and ((target=="mtmuseum.ru" and re.fullmatch(r"/affiche/[^/]+/?",p.path) and p.path.rstrip("/").split("/")[-1] not in ("vystavki","ekskursii","master-klassy","prosvet")) or (target=="new.mtmuseum.ru" and p.path.strip("/"))):
                    detail_url=full
                    break
            chunks=[clean(x) for x in card.stripped_strings if clean(x)]
            venue=next((v for v in venues if any(x.lower().startswith(v.lower()) for x in chunks)),src.get("venue",""))
            key=(start,end,title.lower())
            if key in seen:
                continue
            seen.add(key)
            ev=make_event(src,start.isoformat(),"",title,detail_url or src["url"],
                          venue=venue,categories=["выставка"],status="check",
                          reason="official_exhibition_card")
            ev.update(kind="exhibition",start_date=start.isoformat(),end_date=end.isoformat())
            if not detail_url:
                ev["url_scope"]="listing"
                ev["editor_note"]="Даты по официальной афише; уточнить наличие билетов."
            out.append(ev)
        return out
    for node in soup.find_all(string=True):
        if getattr(node.parent,"name","") in ("script","style"):
            continue
        start,end=parse_exhibition_range(str(node))
        if not start or not end or end<today or start>today+timedelta(days=90):
            continue
        for card in list(node.parents)[:8]:
            txt=clean(card.get_text(" ",strip=True))
            if len(txt)>2200:
                break
            chunks=[clean(x) for x in card.stripped_strings if clean(x)]
            range_chunks=[i for i,x in enumerate(chunks) if parse_exhibition_range(x)==(start,end)]
            if len(range_chunks)!=1:
                continue
            all_ranges=[x for x in chunks if all(parse_exhibition_range(x))]
            if len(all_ranges)!=1:
                break
            if not is_tretyakov and not any(x.lower()=="выставки" for x in chunks):
                continue
            venue=next((v for v in venues if any(x.lower().startswith(v.lower()) for x in chunks)), "")
            detail_url=""
            title=""
            for link in card.find_all("a",href=True):
                full=urljoin(src["url"],link["href"])
                p=urlparse(full)
                detail_pattern=r"/exhibitions/o/[^/]+/?" if is_tretyakov else r"/affiche/[^/]+/?"
                if p.netloc.lower().removeprefix("www.")!=host.removeprefix("www.") or not re.fullmatch(detail_pattern,p.path):
                    continue
                if p.path.rstrip("/").endswith(("/vystavki","/ekskursii","/master-klassy","/prosvet")):
                    continue
                detail_url=full
                label=clean(link.get_text(" ",strip=True))
                if len(label)>3 and label.lower() not in SKIP_TITLES and not all(parse_exhibition_range(label)):
                    title=label
                    break
            if not venue and not detail_url:
                continue
            if not title:
                for h in card.select("h2,h3,h4,[class*='card__title'],[class*='card-title'],[class*='event-title']"):
                    candidate=clean(h.get_text(" ",strip=True))
                    if candidate and candidate.lower() not in SKIP_TITLES and not all(parse_exhibition_range(candidate)):
                        title=candidate
                        break
            if not title and is_tretyakov:
                # The ticket listing puts the plain exhibition name after
                # its date; other text in that sequence is admission metadata.
                for candidate in chunks[range_chunks[0]+1:]:
                    low=candidate.lower()
                    if (low in SKIP_TITLES or any(low.startswith(v.lower()) for v in venues)
                        or re.search(r"вход по билет|^купить|^стоимость|^льгот|^пушкинская|^\d+\+?$",low)):
                        continue
                    if 4<=len(candidate)<=180:
                        title=candidate
                        break
            if not title or title.lower() in ("выставки","постоянная экспозиция","афиша") or len(title)>180:
                continue
            key=(start,end,title.lower())
            if key in seen:
                break
            seen.add(key)
            ev=make_event(src,start.isoformat(),"",title,detail_url or src["url"],
                          venue=venue,categories=["выставка"],status="check",
                          reason="official_exhibition_card")
            ev.update(kind="exhibition",start_date=start.isoformat(),end_date=end.isoformat())
            if not detail_url:
                ev["url_scope"]="listing"
                ev["editor_note"]="Даты по официальной афише; уточнить наличие билетов."
            out.append(ev)
            break
    return out


def extract_rusmuseum_lectures(html, src):
    """The museum's schedule uses dated cards; image anchors are not event links."""
    soup=BeautifulSoup(html,"html.parser")
    today=date.today()
    out=[]
    seen=set()
    month_pat="|".join(sorted(MONTHS,key=len,reverse=True))
    schedule=re.compile(rf"(?<!\d)(\d{{1,2}}\s+(?:{month_pat})(?:\s+20\d{{2}})?)\s*[,|]\s*([01]?\d|2[0-3]):([0-5]\d)",re.I)
    for heading in soup.find_all("h3"):
        title=clean(heading.get_text(" ",strip=True))
        if not title or title.lower() in SKIP_TITLES or re.search(r"^(?:квест|экскурсия|занятие)\b|для детей",title,re.I):
            continue
        # The smallest ancestor containing this title and an explicitly
        # dated session avoids accidentally taking a neighbouring card's date.
        for card in list(heading.parents)[:7]:
            if len(card.find_all("h3"))!=1:
                break
            txt=clean(card.get_text(" ",strip=True))
            if len(txt)>1400 or re.search(r"#\s*архив|отменено|перенесено",txt,re.I):
                break
            matches=list(schedule.finditer(txt))
            if len(matches)!=1:
                continue
            m=matches[0]
            dt=parse_listing_date(m.group(1),today)
            if not dt or not today<=dt<=today+timedelta(days=45):
                break
            tm=f"{int(m.group(2)):02d}:{m.group(3)}"
            if tm=="00:00":  # missing time in the museum's schedule, not midnight
                tm=""
            key=(dt.isoformat(),tm,title.lower())
            if key in seen:
                break
            seen.add(key)
            url=src["url"]
            # Use a true official detail link only if the card contains one.
            for link in card.find_all("a",href=True):
                full=urljoin(src["url"],link["href"])
                path=urlparse(full).path
                if urlparse(full).netloc==urlparse(src["url"]).netloc and re.fullmatch(r"/lectures/[^/]+/?",path):
                    url=full
                    break
            venue=src.get("venue","")
            if "Михайловский (Инженерный) замок" in txt:
                venue="Михайловский (Инженерный) замок"
            ev=make_event(src,dt.isoformat(),tm,title,url,venue=venue,categories=["лекция"],
                          status="check",reason="official_schedule_card")
            if url==src["url"]:
                ev["url_scope"]="listing"
                ev["editor_note"]="Дата по официальному расписанию; уточнить наличие билетов."
            out.append(ev)
            break
    return out


def extract_iskusstvo_calendar(html,src):
    """Use one actual official event card; no site-wide dates or modal text."""
    soup=BeautifulSoup(html,"html.parser")
    today=date.today()
    months="|".join(sorted(MONTHS,key=len,reverse=True))
    pattern=re.compile(rf"(?<!\d)(\d{{1,2}}\s+(?:{months})(?:\s+20\d{{2}})?)\s+в\s+([01]?\d|2[0-3]):([0-5]\d)",re.I)
    def event_url(a):
        u=urljoin(src["url"],a.get("href",""))
        p=urlparse(u)
        return u if p.netloc.lower().removeprefix("www.")=="iskusstvo.org" and re.fullmatch(r"/lektoriy-fonda-iskusstvo-naciy/(?!stranica-)[^/]+/?",p.path) else ""
    rows=[]; seen=set()
    for a in soup.find_all("a",href=True):
        url=event_url(a)
        title=clean(a.get_text(" ",strip=True))
        if not url or len(title)<8 or len(title)>180 or title.lower() in SKIP_TITLES:
            continue
        for card in list(a.parents)[:7]:
            txt=clean(card.get_text(" ",strip=True))
            if len(txt)>1700 or len({event_url(x) for x in card.find_all("a",href=True)}-{""})>1:
                break
            matches=list(pattern.finditer(txt))
            if not matches:
                continue
            cat=event_category(title) or event_category(txt[:350])
            if not cat and re.search(r"арт-завтрак|встреча",title,re.I):
                cat="встреча"
            if cat not in ("лекция","встреча","презентация","мастер-класс","воркшоп","дискуссия","диалог"):
                break
            description=next((clean(p.get_text(" ",strip=True)) for p in card.find_all("p") if len(clean(p.get_text(" ",strip=True)))>45),"")
            for m in matches:
                dt=parse_listing_date(m.group(1),today)
                tm=f"{int(m.group(2)):02d}:{m.group(3)}"
                key=(url,dt,tm)
                if dt and today<=dt<=today+timedelta(days=45) and key not in seen:
                    seen.add(key)
                    ev=make_event(src,dt.isoformat(),tm,title,url,description=description[:400],categories=[cat],status="check",reason="official_calendar_talk")
                    rows.append(ev)
            break
    return rows

def extract_nota_talks(html,src):
    """Dated artist meetings on the library's official illustration project."""
    soup=BeautifulSoup(html,"html.parser")
    txt=clean(soup.get_text(" ",strip=True))
    today=date.today()
    rows=[]
    pattern=r"(?<!\d)(\d{1,2}\.\d{1,2})\s*,?\s*[а-яё]{2}\s+(\d{1,2}:\d{2})\s*(?:\d{1,2}\+)?\s*ВСТРЕЧА С ХУДОЖНИКОМ\s+(.{12,150}?)\s*(?:Регистрация|Больше мероприятий)"
    for m in re.finditer(pattern,txt,re.I):
        dt=parse_listing_date(m.group(1),today)
        title=clean(m.group(3))
        if not dt or not today<=dt<=today+timedelta(days=45) or not re.search(r"художник|иллюстратор",title,re.I):
            continue
        ev=make_event(src,dt.isoformat(),m.group(2),title,src["url"],categories=["встреча","иллюстрация"],status="check",reason="official_project_schedule")
        ev["url_scope"]="listing"
        rows.append(ev)
    return rows

def collect_source(src):
    adapter=src.get("adapter","")
    if adapter=="ges2":
        return extract_ges2(src)
    html=fetch(src["url"])
    candidates=[] if adapter in ("exhibition_cards","iskusstvo_calendar","nota_talks") else extract_jsonld(html,src)
    if adapter=="iskusstvo_calendar":
        return extract_iskusstvo_calendar(html,src)
    if adapter=="nota_talks":
        return extract_nota_talks(html,src)
    if adapter.startswith("sketch_"):
        from sketch_sources import extract as extract_sketch
        candidates=extract_sketch(html,src,make_event,parse_price)
    elif adapter=="hse":
        candidates.extend(extract_hse(html,src))
    elif adapter=="rusimp":
        candidates.extend(extract_rusimp(html,src))
    elif adapter=="rnb":
        candidates.extend(extract_rnb(html,src))
    elif adapter=="rusmuseum_lectures":
        candidates.extend(extract_rusmuseum_lectures(html,src))
    elif adapter=="exhibition_cards":
        candidates.extend(extract_exhibition_cards(html,src))
    elif adapter=="event_links":
        candidates.extend(extract_event_links(html,src))
    elif adapter=="single_event_page":
        candidates.extend(extract_single_event_page(html,src))
    elif adapter=="zotov":
        candidates.extend(extract_zotov(html,src))
    elif adapter=="mamm":
        candidates.extend(extract_mamm(html,src))
    elif adapter=="design_mate":
        candidates.extend(extract_design_mate(html,src))
    elif adapter=="open_call_listing":
        candidates.extend(extract_open_call_listing(html,src))
    elif adapter=="telegram_digest":
        candidates.extend(extract_telegram_digest(html,src))
    elif adapter=="telegram_channel_events":
        candidates.extend(extract_telegram_channel_events(html,src))

    return candidates

def main():
    cfg=load_json(SOURCES,{"sources":[]})
    db=load_json(DB,{"schema_version":1,"events":[]})
    # Design Mate used to be parsed by the generic link adapter, which
    # produced wrong repeated titles and misclassified non-Moscow events.
    # Rebuild this discovery source from scratch on every run.
    current_events=[
        e for e in db.get("events",[])
        if str(e.get("source") or "") != "Design Mate — календарь"
    ]
    from dedupe_exhibitions import collapse_exhibitions
    current_events=collapse_exhibitions(current_events)
    existing={e.get("id"):e for e in current_events}
    occurrence_index={
        (e.get("city"),e.get("date"),str(e.get("url","")).strip().lower(),
         re.sub(r"\W+","",str(e.get("title","")).lower())):e.get("id")
        for e in current_events if e.get("id") and e.get("url")
    }
    url_date_index={
        (e.get("city"),e.get("date"),str(e.get("url","")).strip().lower()):e.get("id")
        for e in current_events if e.get("id") and e.get("url")
    }
    url_title_index={
        (e.get("city"),str(e.get("url","")).strip().lower(),
         re.sub(r"\W+","",str(e.get("title","")).lower())):e.get("id")
        for e in current_events if e.get("id") and e.get("url") and e.get("title")
    }
    found=0
    for configured_src in cfg.get("sources",[]):
        src = dict(configured_src)
        if src.get("adapter") == "rnb":
            today = date.today()
            src["url"] = re.sub(r"date_from=\d{4}-\d{2}-\d{2}", "date_from=" + today.isoformat(), src["url"])
            src["url"] = re.sub(r"date_to=\d{4}-\d{2}-\d{2}", "date_to=" + (today + timedelta(days=90)).isoformat(), src["url"])
        if "pushkinmuseum.art" in src["url"]:
            src["href_contains"] = ["/events/archive/" if re.fullmatch(r"/events/archive/\d{4}/", p) else p for p in src.get("href_contains", [])]
        adapter=src.get("adapter","")
        candidates=[]
        successful_attempt=False
        for url in dict.fromkeys([src["url"], *src.get("fallback_urls",[])]):
            attempt_src=dict(src,url=url)
            try:
                candidates=collect_source(attempt_src)
                successful_attempt=True
            except Exception as exc:
                print(f"WARN {src['name']} {url}: {exc}",file=sys.stderr)
                continue
            if candidates:
                if url!=src["url"]:
                    print(f"FALLBACK {src['name']}: {url} candidates={len(candidates)}")
                src=attempt_src
                break
        if not successful_attempt:
            print(f"FAILED_SOURCE {src['name']}: all configured URLs failed",file=sys.stderr)
        source_filtered=0
        source_added=0
        for n in candidates:
            from quality_gate import exclusion_reason
            if exclusion_reason(n):
                source_filtered+=1
                continue
            occ=(n.get("city"),n.get("date"),str(n.get("url","")).strip().lower(),
                 re.sub(r"\W+","",str(n.get("title","")).lower()))
            old_id=occurrence_index.get(occ)
            if n.get("url_scope")=="listing":
                # A schedule card must not replace a reviewed/specific detail
                # page for the same lecture. Check date, title, source and time.
                matches=[e for e in existing.values()
                         if e.get("city")==n.get("city") and e.get("date")==n.get("date")
                         and e.get("source")==n.get("source")
                         and re.sub(r"\W+","",str(e.get("title","")).lower())==occ[3]
                         and (not e.get("time") or not n.get("time") or e.get("time")==n.get("time"))]
                if matches and any(e.get("url")!=n.get("url") and e.get("url_scope")!="listing" for e in matches):
                    continue
            # A specific official event URL on the same date is a stronger
            # duplicate signal than slightly different editorial titles.
            # Do not use this shortcut for a source's shared listing URL.
            n_url=str(n.get("url","")).strip().lower()
            src_url=str(src.get("url","")).strip().lower()
            if not old_id and n_url and n_url != src_url and n.get("url_scope")!="listing" and not adapter.startswith("sketch_") and not src.get("split_programs"):
                old_id=url_date_index.get((n.get("city"),n.get("date"),n_url))
            host=urlparse(n_url).netloc.lower() if n_url else ""
            if not old_id and n.get("kind")=="exhibition" and n.get("url_scope")!="listing":
                matches=[e for e in existing.values() if e.get("city")==n.get("city") and str(e.get("url","")).strip().lower()==n_url]
                if matches:
                    matches.sort(key=lambda e:(e.get("status")!="approved",e.get("date","")))
                    old_id=matches[0]["id"]
            # Winzavod and AZ previously stored the wrong end-date/opening-time
            # from page chrome. Match their existing approved records by stable
            # detail URL + title so a corrected scrape repairs facts instead of
            # creating a duplicate candidate.
            if not old_id and n.get("kind")=="exhibition" and n.get("url_scope")!="listing" and n_url and any(h in host for h in ("winzavod.ru","museum-az.com","rgub.ru")):
                old_id=url_title_index.get((
                    n.get("city"),n_url,re.sub(r"\W+","",str(n.get("title","")).lower())
                ))
            if old_id and old_id in existing:
                old=existing[old_id]
                final_status=old.get("status") if old.get("status") in ("approved","rejected") else n.get("status","new")
                editor_note=old.get("editor_note","")
                reviewed_at=old.get("reviewed_at","")
                discovered_at=old.get("discovered_at") or n.get("discovered_at")
                editorial_description = old.get("description") if old.get("description_editorial") else None
                old.update(n)
                if editorial_description is not None:
                    old["description"] = editorial_description
                old["id"]=old_id
                old["status"]=final_status
                old["editor_note"]=editor_note
                old["reviewed_at"]=reviewed_at
                old["discovered_at"]=discovered_at
            elif n["id"] not in existing:
                existing[n["id"]]=n
                occurrence_index[occ]=n["id"]
                if n_url:
                    url_date_index[(n.get("city"),n.get("date"),n_url)]=n["id"]
                    url_title_index[(n.get("city"),n_url,re.sub(r"\W+","",str(n.get("title","")).lower()))]=n["id"]
                found+=1
                source_added+=1
        print(f"SOURCE {src['name']}: candidates={len(candidates)} new={source_added} filtered={source_filtered} adapter={adapter} url={src['url']}")
        if not candidates:
            print(f"EMPTY_SOURCE {src['name']}: adapter={adapter} url={src['url']} (inspect listing links, date format, or blocked fetch)",file=sys.stderr)

    db["updated_at"]=datetime.now(timezone.utc).date().isoformat()
    db["events"]=sorted(existing.values(),key=lambda e:(e.get("date",""),e.get("time",""),e.get("title","")))
    DB.write_text(json.dumps(db,ensure_ascii=False,indent=2)+"\n","utf-8")
    print(f"Collector found {found} raw new candidates before validation; temporary total {len(db['events'])}")

if __name__=="__main__":
    main()

