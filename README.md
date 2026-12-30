<p align="center">
  <img src="website/favicon.svg" width="88" alt="nomnom app icon">
</p>

<p align="center">
  <img src="docs/banner.svg" alt="nomnom: an allergy diary that finds the cause" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-ff5b1f?style=flat-square" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/platform-android%20%C2%B7%20ios-111110?style=flat-square" alt="Android and iOS">
  <img src="https://img.shields.io/badge/built%20with-expo-111110?style=flat-square&logo=expo&logoColor=white" alt="Built with Expo">
  <a href="https://nomnom.nirjalbhurtel.com.np/database.html"><img src="https://img.shields.io/badge/database-378%20dishes%20%C2%B7%2042%20cuisines-ff5b1f?style=flat-square" alt="378 dishes from 42 cuisines"></a>
  <img src="https://img.shields.io/badge/your%20data-stays%20on%20your%20phone-2b0d00?style=flat-square" alt="Your data stays on your phone">
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-ff5b1f?style=flat-square" alt="PRs welcome"></a>
</p>

<p align="center">
  <a href="https://nomnom.nirjalbhurtel.com.np"><b>website</b></a> ·
  <a href="https://nomnom.nirjalbhurtel.com.np/database.html"><b>food database</b></a> ·
  <a href="https://nomnom.nirjalbhurtel.com.np/contribute.html"><b>contribute</b></a> ·
  <a href="#getting-started"><b>run it</b></a>
</p>

<br>

You react to something, but you ate a dozen things that day. **nomnom** keeps a quick log of what you eat and when you react, and works out which foods, ingredients and compounds keep showing up before your reactions, so you walk into an allergist's office with a short list of suspects instead of a guess.

> [!IMPORTANT]
> nomnom shows **patterns, not a diagnosis**. It cannot tell you that something is safe to eat. If you have trouble breathing or swelling, get emergency care.

## What it does

| | |
|---|---|
| 🟠 **Log meals fast** | Type a food, scan a barcode (via [Open Food Facts](https://world.openfoodfacts.org)), or pick one of hundreds of dishes from 40+ cuisines (dal bhat, pad thai, white pasta…) and tap off whatever wasn't in yours. Save the dishes you eat often as your own. |
| 🟠 **Log reactions** | Time, severity 1–5, symptoms, a note. |
| 🟠 **Find suspects** | Every food gets a score: how much more often a reaction follows it than follows your average meal. **×1** = no different, **×3** = three times as often. Daily staples stay near ×1; the thing you only ate on bad days rises to the top. |
| ⏱️ **2h vs 48h** | Fast (classic IgE-type) and delayed (intolerance-type) reactions are scored separately. |
| 🧪 **Foods vs compounds** | Foods map to allergens and compounds: the 14 major allergens, histamine, salicylates, sulfites, nightshades, red-meat/alpha-gal, pollen-related PR-10 and LTP proteins. Tomato + wine + aged cheese together can point at histamine. |
| 🩺 **By symptom** | Look at hives only, or headaches only, so hay-fever days don't blur food results. |
| 🗓️ **See the year** | A year wheel shows when you react, so pollen-season patterns stand out. |
| 🔒 **Own your data** | Everything stays on your phone. Export a CSV for spreadsheets or a full JSON backup, and import it back on a new phone. |

## Privacy

> [!TIP]
> No accounts, no analytics, no server of ours holding your data.

Your meals, reactions and dishes **never leave your phone**. The app only goes online to:

1. download the food database (`foods.json`) from the website, so it improves without app updates, and
2. look up a barcode on Open Food Facts when you scan one.


## How the scoring works

For each meal, every food in it is one *exposure*. An exposure is a *hit* if a reaction follows within the window (0–2h or 2–48h). A meal only counts as a clean exposure once its window has fully passed.

```
baseline  p0  = hits / exposures               (over all foods)
food     lift = ((k + M·p0) / (n + M)) / p0     (k hits out of n exposures, M = 2)
```

The `M` term pulls rarely-eaten foods toward ×1, so one bad day can't make a food look guilty. A suspect is highlighted when `lift ≥ 1.5` with at least 2 hits. Compounds are scored the same way, with each meal's foods expanded to their compounds.

> [!NOTE]
> What it can't do: separate foods you **always** eat together (if mussels only ever came with prawns, both score the same), or prove anything causal. That's what an allergist and testing are for.

The code is in [`src/lib/analysis.js`](src/lib/analysis.js), with tests in [`src/lib/analysis.test.js`](src/lib/analysis.test.js).

## Getting started

You need Node 20+, and for running on a phone either an Android device with USB debugging or an emulator (iOS needs a Mac or [EAS Build](https://docs.expo.dev/build/introduction/)).

```bash
git clone https://github.com/erwinschrodinger1/nomnom.git
cd nomnom
npm install

npm test                  # scoring, database, import/export tests
npx expo lint             # lint
npx expo run:android      # build a development app and install it on a connected phone
npx expo start            # afterwards: start the dev server
```

nomnom uses native modules (camera, SQLite, gestures, file sharing), so it runs as a [development build](https://docs.expo.dev/develop/development-builds/introduction/), not in Expo Go. Rebuild (`npx expo run:android`) whenever a native dependency changes.

### Try it with sample data

[`data/seed-backup.json`](data/seed-backup.json) is a fake year of history with planted causes (shrimp → hives within an hour, wine/cheese/salami → headaches the next day, spring hay fever). Copy it to your phone and import it: **history → backup → import a backup**.

```bash
adb push data/seed-backup.json /sdcard/Download/
python3 data/make_seed.py   # regenerate it (deterministic)
```

## The food database

`website/foods.json` is generated from [`data/build_foods.py`](data/build_foods.py), which holds:

- `GROUPS`: allergen/compound → keywords that match inside food names ("green apples" matches `apple`),
- `OVERRIDES`: exact answers for phrases that would otherwise match wrongly (`coconut milk` is not dairy, `rice noodles` are not wheat; the longest keyword wins),
- `CUISINES`: cuisine → dish → typical ingredients.

To ship an update: edit the script, bump `VERSION`, set `NOTES`, run `python3 data/build_foods.py`, run `npm test`, and deploy the website. Phones pick it up the next time they're online and ask before applying it.

The app bundles a copy of `foods.json` too, so it works offline and on first launch.

## Project layout

```
src/app/            screens (Expo Router): index.js is the whole one-page app
src/components/     page sections and sheets (LogCard, Suspects, YearWheel, History, ScanSheet…)
src/lib/            analysis.js (scoring), db.js (SQLite), compounds.js (database updates),
                    openfoodfacts.js (barcodes), export.js (CSV/JSON backup), ui.js (design system)
data/               build_foods.py (database source), make_seed.py (sample data)
website/            the static website: index.html, database.html, contribute.html, foods.json
assets/             icon and splash
```

## Website

`website/` is a plain static site (no build step). Deploy the folder to any static host and point `nomnom.nirjalbhurtel.com.np` at it. It also serves `foods.json`, which the app downloads.

## Contributing

Dish and ingredient fixes, compound mappings, bug reports and code are all welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Please also read the [code of conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © the nomnom contributors

<br>

<p align="center">
  <img src="website/favicon.svg" width="40" alt=""><br>
  <sub>made in nepal, for everyone who's ever wondered <i>"what did i eat?"</i></sub>
</p>
