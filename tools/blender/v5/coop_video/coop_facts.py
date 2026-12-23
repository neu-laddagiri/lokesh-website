"""
Every word and number the co-op video shows, read from src/lib/coop-data.json and derived the way src/lib/coop.ts
derives them (the site's own formatting). Nothing here is typed by hand except fixed phrases the site already uses:
the title (coop-intro.tsx), the stat labels (coop.ts SEARCH_COUNTERS and the badge chapter's OUTCOMES), the map
captions (coop.ts COOP_CAPTIONS), and the illustrative note (the badge chapter's wording, "exact" for "real").

Rules this follows (handoff/v5/SCENE-BRIEF.md and the data file's own notes): a stat whose value is null is left out
(career fairs are null, so they never appear); no company is named except Verisk; no grades; sentence case labels.
"""

import json
import os

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
with open(os.path.join(REPO, "src", "lib", "coop-data.json"), encoding="utf-8") as _f:
    DATA = json.load(_f)

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]


def _parts(iso):
    y, m, d = (int(x) for x in iso.split("-"))
    return y, m, d


def long_date(iso):
    """'2026-09-29' to 'September 29' (coop.ts longDate)."""
    _, m, d = _parts(iso)
    return f"{MONTHS[m - 1]} {d}"


def short_date(iso):
    """'2026-11-02' to 'Nov 2' (coop.ts shortDate)."""
    _, m, d = _parts(iso)
    return f"{MONTHS[m - 1][:3]} {d}"


def day_number(iso):
    import datetime
    y, m, d = _parts(iso)
    return datetime.date(y, m, d).toordinal()


S = DATA["search"]
C = DATA["coop"]
M = DATA["map"]

COMPANY = C["company"]
ROLE = C["title"]
CITY = C["location"].split(",")[0]
_sy, _sm, _ = _parts(C["start"])
_ey, _em, _ = _parts(C["end"])
DATES = (f"{long_date(C['start'])} to {long_date(C['end'])}, {_ey}" if _sy == _ey
         else f"{long_date(C['start'])}, {_sy} to {long_date(C['end'])}, {_ey}")

SEARCH_YEAR = _parts(S["firstApplication"])[0]
# coop-intro.tsx TITLE, with the year read from the data.
TITLE_LINES = [f"Fall {SEARCH_YEAR}.", "One co-op search."]

TOTAL = S["coopApplications"]
_busiest_key, BUSIEST_COUNT = max(S["applicationsByMonth"].items(), key=lambda kv: kv[1])
BUSIEST_MONTH = MONTHS[int(_busiest_key.split("-")[1]) - 1]

# Scene 2: the search in numbers, in coop.ts SEARCH_COUNTERS order. kind "count" rolls up; "date" is printed.
_stats = [
    ("count", S["coopApplications"], "co-op applications"),
    ("count", S["companies"], "companies"),
    ("date", long_date(S["firstApplication"]), "first application"),
    ("count", BUSIEST_COUNT, f"applications in {BUSIEST_MONTH}"),
    ("count", S["tailoredResumes"], "tailored resumes"),
    ("count", S["networkingContacts"], "people met along the way"),
    ("count", S["careerFairsAttended"], "career fairs attended"),
]
STATS = [s for s in _stats if s[1] is not None]

INVITES = S["interviewInvites"]
INVITES_LABEL = "interview invites"

# Scene 3: where each application stood the day he said yes (the badge chapter's OUTCOMES).
OUTCOMES = [
    ("rejected", S["rejected"], "rejected"),
    ("withdrawn", S["withdrawn"], "withdrawn"),
    ("pending", S["stillPendingWhenAccepted"], "still pending when I said yes"),
    ("yes", S["accepted"], "yes"),
]
NOTE = "Which ticket lands where is illustrative; the counts are exact."

# Scene 4: the dated steps, and the day count from application to offer.
STEPS = [{"iso": s["date"], "date": short_date(s["date"]), "label": s["label"]} for s in C["timeline"]]
_d0 = day_number(STEPS[0]["iso"])
for _s in STEPS:
    _s["day"] = day_number(_s["iso"]) - _d0
SPAN_DAYS = STEPS[-1]["day"]
DAYS_TO_OFFER = S["daysFromVeriskApplicationToOffer"]
DAYS_LABEL = "days from application to offer"

# Scene 5: the two places (coordinates come through prep_map.py's meta.json).
ORIGIN_CITY = M["origin"]["label"].split(",")[0]
OFFICE_LABEL = M["office"]["label"]
CAPTION_FROM = f"From a summer studying abroad in {ORIGIN_CITY}"
CAPTION_TO = f"to {COMPANY}'s office in downtown {CITY}"
MAP_CREDIT = "Map data: Natural Earth (public domain)"

# Scene 6: the badge.
BADGE_LINES = {"company": COMPANY, "role": ROLE, "city": CITY, "dates": DATES}


def check():
    problems = []
    if S["rejected"] + S["withdrawn"] != S["rejectedOrWithdrawn"]:
        problems.append("rejected + withdrawn != rejectedOrWithdrawn")
    if sum(n for _, n, _ in OUTCOMES) != TOTAL:
        problems.append("outcomes do not sum to the total")
    if sum(S["applicationsByMonth"].values()) != TOTAL:
        problems.append("applicationsByMonth does not sum to the total")
    if INVITES > TOTAL:
        problems.append("more invites than applications")
    text = " ".join([*TITLE_LINES, *(s[2] for s in STATS), NOTE, *(s["label"] for s in STEPS), CAPTION_FROM,
                     CAPTION_TO, OFFICE_LABEL, ROLE, DATES])
    if "\u2014" in text or "\u2013" in text:
        problems.append("a dash crept into the copy")
    if problems:
        raise SystemExit("coop-data.json problem: " + "; ".join(problems))


check()

if __name__ == "__main__":
    print(TITLE_LINES)
    for s in STATS:
        print(s)
    print(INVITES, INVITES_LABEL)
    for o in OUTCOMES:
        print(o)
    for s in STEPS:
        print(s)
    print(DAYS_TO_OFFER, DAYS_LABEL, SPAN_DAYS)
    print(CAPTION_FROM, "/", CAPTION_TO, "/", OFFICE_LABEL)
    print(BADGE_LINES)
