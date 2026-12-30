# Contributing to nomnom

Thanks for helping. nomnom is used by people trying to work out what makes them ill, so accuracy and privacy matter more than features. Small, careful changes are the most valuable kind.

## Ways to help

| You want to… | Do this |
|---|---|
| Report a bug | [Open an issue](https://github.com/erwinschrodinger1/nomnom/issues/new?template=bug_report.md) with steps, what you expected, and your phone/OS. Never attach your real history. |
| Add or fix a dish | [Open a dish issue](https://github.com/erwinschrodinger1/nomnom/issues/new?template=dish.md), or a pull request editing `CUISINES` in `data/build_foods.py`. |
| Fix a compound mapping ("X shouldn't count as dairy") | Pull request editing `GROUPS` or `OVERRIDES` in `data/build_foods.py`, **with a source**. |
| Improve the app or website | Open an issue first for anything bigger than a bug fix, so we can agree on the approach. |

## Ground rules

1. **No medical claims without a source.** Adding a food to an allergen or compound group needs a link to a reputable source (allergy society, peer-reviewed paper, national food agency, allergen labelling law) in the PR description. "I read it somewhere" isn't enough.
2. **Privacy is not negotiable.** Personal data stays on the phone. No analytics, tracking, accounts or new network calls without an issue and agreement first. Never paste real logs into issues; use `data/seed-backup.json` or a minimal example.
3. **Patterns, not diagnoses.** Copy must never tell someone a food is safe, or that they definitely have an allergy.
4. **Keep it small.** Prefer what's already in the codebase, the platform, or an installed dependency over new code. New dependencies (especially native ones, which force everyone to rebuild) need a reason.

## Development setup

```bash
npm install
npm test               # must pass
npx expo lint          # must be clean
npx expo run:android   # development build on a connected phone or emulator
```

Use `npx expo install <package>` rather than `npm install <package>`, so versions match the Expo SDK. See [AGENTS.md](AGENTS.md) for Expo-specific notes.

Sample data for manual testing: `adb push data/seed-backup.json /sdcard/Download/`, then **history → backup → import a backup**.

## Database contributions

The database source is `data/build_foods.py`; `website/foods.json` is generated, so don't edit it by hand.

**Dishes** (`CUISINES`): `"dish name": "ingredient, ingredient, ..."`

- Lowercase names, the most common local name (add the English name in brackets only if it's ambiguous).
- List a *typical* recipe's ingredients, the ones that matter for allergies: grains, dairy, eggs, nuts, seeds, seafood, soy, legumes, sauces, spices, oils. Skip water and salt.
- Use plain ingredient words the keywords can match (`wheat flour`, `fish sauce`, `peanut`), not brands.
- Dish names must be unique across cuisines (the build fails on duplicates).

**Compounds** (`GROUPS` / `OVERRIDES`):

- Keywords match whole words, plus plurals (`apple` matches `green apples`; `strawberry` matches `strawberries`).
- The longest keyword wins and uses up its words. If a phrase is being misread, add an `OVERRIDES` entry with its exact list (`"coconut milk": []`).
- Add a test in `src/lib/analysis.test.js` for any tricky phrase you fix.

Then:

```bash
python3 data/build_foods.py   # regenerate foods.json
npm test
```

Bump `VERSION` and set `NOTES` only when preparing a release of the database; maintainers can do this when merging.

## Code style

- Plain JavaScript, React Native, Expo Router. Match the surrounding code: naming, comment density, file layout.
- Design system lives in `src/lib/ui.js` (`C` colors, `F` fonts, `T` text styles, `Card`, `Chip`, `Seg`, `Button`, `Sheet`). Use it rather than new colors or one-off components.
- UI copy is lowercase and short. Labels say what things are; long explanations go in the small grey text.
- Comments explain *why*, in one line.
- Accessibility: real buttons with `accessibilityRole`, labels on icon-only buttons, touch targets ≥ 44px, text contrast ≥ 4.5:1.
- New non-trivial logic comes with a test (`npm test`).

## Pull requests

- One topic per PR, small commits with clear messages (`feat(scan): …`, `fix(history): …`, `data: add burmese dishes`).
- Describe what changed and why; link the issue. Include a screenshot for UI changes.
- Checklist: `npm test` passes, `npx expo lint` is clean, no real personal data in the diff, sources linked for any compound mapping.

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE), and to follow the [code of conduct](CODE_OF_CONDUCT.md).
