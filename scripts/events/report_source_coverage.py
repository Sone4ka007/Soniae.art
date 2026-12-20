#!/usr/bin/env python3
import json
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path
from editor_queue import active, reason, dedupe_pending

ROOT=Path(__file__).resolve().parents[2]
DB=ROOT/"content/events.json"
SOURCES=ROOT/"events/sources.json"

def main():
    today=date.today()
    end=today+timedelta(days=45)
    db=json.loads(DB.read_text("utf-8"))
    cfg=json.loads(SOURCES.read_text("utf-8"))
    events=[e for e in db.get("events",[]) if active(e,today) and
            (str(e.get("date","")) <= end.isoformat() or e.get("kind")=="open_call")]
    pending=[e for e in events if e.get("status") in ("new","check")]
    eligible,duplicates=dedupe_pending([e for e in pending if not reason(e,today)],db.get('events',[]))
    print(f"SOURCE COVERAGE {today.isoformat()}..{end.isoformat()} (open calls include longer deadlines)")
    for city in sorted({str(e.get("city") or "") for e in events}):
        rows=[e for e in events if e.get("city")==city]
        print(city, dict(Counter(e.get("status") for e in rows)),
              "pending_for_sheet",sum(e.get("city")==city for e in eligible))
    print("EDITOR_QUEUE pending:",len(pending),"eligible:",len(eligible),
          "duplicates:",duplicates,"exclusions:",dict(Counter(reason(e,today) for e in pending if reason(e,today))))
    counts=Counter(str(e.get("source") or "") for e in events)
    zero=[src for src in cfg.get("sources",[]) if not counts[src.get("name","")] and not counts[src.get("venue","")]]
    print("\nConfigured sources with no active DB record (not necessarily a failed parser):")
    for src in zero:
        print(f"- {src.get('city','')}: {src.get('name','')} :: {src.get('url','')}")
    print(f"Zero active records: {len(zero)}/{len(cfg.get('sources',[]))}")
    print("Inspect per-source SOURCE, EMPTY_SOURCE, EMPTY_LINKS and WARN output for actual collection failures.")

if __name__=="__main__":
    main()
