# Exercise: format a dosage as a sig

One function is unfinished on purpose: `formatSig` in `src/format-sig.ts`. The rest of stage 1 is implemented. The app builds, lints, and tests pass while this function returns `""`.

The skipped tests in `src/format-sig.test.ts` are the spec. Remove `.skip` from each `it.skip` in that file, implement the function, and run:

```bash
npm test
```

Stop when those tests pass. You should not need to change the tests that are already running.

## What the screen does today

`dosageDisplay` in `src/display.ts` calls `formatSig`.

- If any `dosageInstruction.text` is present, that text is what the dosage column shows. This does not depend on `formatSig`.
- If there is no text and `formatSig` returns a non-empty string, the column shows that string.
- If there is no text, `formatSig` returns `""`, and the instruction still has a dose, route, or timing, the column says **Not formatted yet**.
- If none of those are present, the column says **No dosage text**.

The public sandbox often omits `dosageInstruction.text` and sends `doseQuantity.value` of `1` with no unit, plus `timing.repeat` of frequency 1, period 1, periodUnit `"d"`. Those rows say "Not formatted yet" until `formatSig` returns `1 once daily`.

`asNeededBoolean` is not passed in. Do not add it for this exercise.

## Contract

Input is the first dosage instruction, already narrowed to `DosageInstruction` in `src/types.ts`, or `undefined`.

Return one string, or `""` when there is nothing to say. Do not return the placeholders. The screen adds those.

1. If `dosage` is missing, return `""`.
2. If `dosage.text` trims to a non-empty string, return that trimmed string and ignore every other field. A whitespace-only `text` does not count.
3. Otherwise join the parts below with single spaces, and leave a part out when you do not have it.
   - **Dose.** Use only `doseAndRate[0].doseQuantity`. If `value` is a finite number, start with `String(value)`. If `unit` trims to a non-empty string, add a space and that unit. If `value` is missing, skip the dose. Do not invent "tablet" or any other unit.
   - **Route.** Use `route.text` trimmed. Do not read codings, and do not translate "oral" into "by mouth".
   - **Frequency.** If `timing.code.text` trims to a non-empty string, use that exact string and do not also use `timing.repeat`. Otherwise use `timing.repeat` only when `period` is `1` and `periodUnit` is exactly `"d"`:
     - frequency `1` → `once daily`
     - frequency `2` → `twice daily`
     - an integer frequency of `3` or more → `${frequency} times daily`
     - anything else, including `2.5`, hourly, weekly, or a period other than `1` → no frequency phrase
4. If no part was added, return `""`.

Examples the skipped tests lock in:

| Input | Return |
| --- | --- |
| text `"  Take 1 tablet by mouth twice daily  "` plus any structured fields | `Take 1 tablet by mouth twice daily` |
| text `"   "` and dose 500 mg | `500 mg` |
| 1 tablet, route `by mouth`, frequency 2 / period 1 / `"d"` | `1 tablet by mouth twice daily` |
| 1 tablet, code text `every morning`, and also a twice-daily repeat | `1 tablet every morning` |
| value 1, no unit, frequency 1 / period 1 / `"d"` | `1 once daily` |
| 2 tablet, frequency 3 / period 1 / `"d"` | `2 tablet 3 times daily` |
| 1 tablet, frequency 2.5 / period 1 / `"d"` | `1 tablet` |
| frequency 1 / period 4 / `"h"` and nothing else | `""` |
| `undefined` or `{}` | `""` |

There is also a skipped test that the dosage cell shows `1 tablet by mouth twice daily` once `formatSig` does. That goes through `dosageDisplay`, so you do not wire the screen up yourself.

## Hints

- `String(1)` is `"1"`. You do not need a date or number formatter.
- Read `doseAndRate?.[0]` only. Later entries are out of scope.
- A small helper that returns `""` or one phrase keeps the join obvious: `parts.filter(Boolean).join(" ")`.
- The passing test named "leaves an out-of-scope hourly timing as not formatted" should still pass. Hourly is not part of this function. `formatSig` returns `""` for that input, and the screen keeps the placeholder.
- Delete the `void dosage` line in the stub. It is only there so an unused parameter still type-checks.

## Check

```bash
npm test
npm run type-check
npm run lint
```

The GitHub Actions workflow runs those, plus `npm run build`.
