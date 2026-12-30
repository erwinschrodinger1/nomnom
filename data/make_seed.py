#!/usr/bin/env python3
"""Makes data/seed-backup.json: a fake but realistic year of nomnom history, with planted causes.

Load it in the app: history → backup → import a backup. Then check the app finds what was planted:
  1. shrimp / prawn  -> hives within ~1h, most times          (2h suspects, compound: Shellfish)
  2. wine, aged cheese, salami -> headache/gut 6-20h later     (48h suspects, compound: Histamine-rich)
  3. spring pollen: sneezy Mar-May, itchy mouth from apple and carrot in April (year wheel, compound: PR-10)
Everything else is noise: daily staples, world dishes, a few random reactions.

Run: python3 data/make_seed.py
"""
import json, pathlib, random
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

random.seed(7)  # same file every run
TZ = ZoneInfo("Asia/Kathmandu")
ROOT = pathlib.Path(__file__).resolve().parent.parent
DB = json.loads((ROOT / "website" / "foods.json").read_text())
START, END = date(2026, 2, 1), date(2026, 12, 29)

MY_DISHES = {"mum's chicken curry": ["chicken", "onion", "garlic", "ginger", "tomato", "garam masala", "yogurt", "mustard oil"]}
ALL_DISHES = {**DB["dishes"], **MY_DISHES}

BREAKFAST = [["oats bowl"], ["toast", "egg", "butter", "black tea"], ["sel roti", "masala chai"], ["poha", "masala chai"], ["aloo paratha", "yogurt"]]
LUNCH = ["dal bhat", "dal bhat", "dal bhat", "dal bhat tarkari", "momo", "chow mein", "khichdi", "chicken curry", "mum's chicken curry", "fried rice"]
DINNER = ["dal bhat", "white pasta", "tomato pasta", "pizza margherita", "butter chicken", "palak paneer", "chana masala", "ramen", "bibimbap",
          "green curry", "burger", "shakshuka", "falafel", "greek salad", "mushroom risotto", "jhol momo", "chicken biryani", "fish curry"]
SHRIMP_DISHES = ["pad thai", "tom yum", "gambas al ajillo", "prawn malai curry", "goi cuon", "paella", "laksa"]
HISTAMINE_NIGHT = [["red wine", "parmesan cheese", "salami", "crackers"], ["red wine", "cheddar", "grapes"], ["beer", "pepperoni pizza"]]


def meal(local_dt, items):
    """items: dish names and/or plain foods; dishes expand like the app does ([dish, *ingredients])."""
    foods = []
    for it in items:
        foods += [it, *ALL_DISHES[it]] if it in ALL_DISHES else [it]
    return {"t": local_dt.astimezone(ZoneInfo("UTC")).strftime("%Y-%m-%dT%H:%M:%S.000Z"), "foods": list(dict.fromkeys(foods))}


def at(d, hh, mm, jitter=25):
    return datetime(d.year, d.month, d.day, hh, mm, tzinfo=TZ) + timedelta(minutes=random.randint(-jitter, jitter))


def reaction(dt, severity, symptoms, note=None):
    return {"t": dt.astimezone(ZoneInfo("UTC")).strftime("%Y-%m-%dT%H:%M:%S.000Z"), "severity": severity, "symptoms": symptoms, "note": note}


meals, reactions = [], []
d = START
while d <= END:
    meals.append(meal(at(d, 8, 0), random.choice(BREAKFAST)))
    meals.append(meal(at(d, 13, 15), [random.choice(LUNCH)]))

    dinner_t = at(d, 19, 45)
    roll = random.random()
    if roll < 0.13:  # ~once a week: something with shrimp or prawn
        meals.append(meal(dinner_t, [random.choice(SHRIMP_DISHES)]))
        if random.random() < 0.8:
            reactions.append(reaction(dinner_t + timedelta(minutes=random.randint(25, 95)), random.choice([3, 3, 4]),
                                      ["skin / hives", "itchy mouth"] + (["swelling"] if random.random() < 0.3 else []),
                                      random.choice([None, "lips tingling", "hives on arms"])))
    else:
        meals.append(meal(dinner_t, [random.choice(DINNER)]))

    if random.random() < 0.09:  # a wine-and-cheese night
        night = at(d, 21, 30)
        meals.append(meal(night, random.choice(HISTAMINE_NIGHT)))
        if random.random() < 0.55:
            reactions.append(reaction(night + timedelta(hours=random.uniform(6, 20)), 2,
                                      random.choice([["headache"], ["gut"], ["headache", "nose / eyes"]]), random.choice([None, "woke up with a headache"])))

    if d.month == 4 and random.random() < 0.25:  # birch season snack
        snack = at(d, 16, 30)
        meals.append(meal(snack, [random.choice(["apple", "carrot sticks", "green apple"])]))
        if random.random() < 0.6:
            reactions.append(reaction(snack + timedelta(minutes=random.randint(5, 30)), 1, ["itchy mouth"], "itchy mouth right after"))

    if d.month in (3, 4, 5) and random.random() < 0.22:  # hay fever days
        reactions.append(reaction(at(d, 10, 30, 120), random.choice([1, 2]), ["nose / eyes"], random.choice([None, "sneezing all morning"])))

    if random.random() < 0.02:  # unrelated noise
        reactions.append(reaction(at(d, random.randint(9, 21), 0, 60), random.choice([1, 2]), [random.choice(["gut", "headache", "skin / hives"])]))

    d += timedelta(days=1)

out = ROOT / "data" / "seed-backup.json"
out.write_text(json.dumps({"app": "nomnom", "exported": datetime.now(ZoneInfo("UTC")).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
                           "database": DB["version"], "meals": meals, "reactions": reactions, "dishes": MY_DISHES}, indent=1) + "\n")
print(f"wrote {out}: {len(meals)} meals, {len(reactions)} reactions, {len(MY_DISHES)} custom dish")
