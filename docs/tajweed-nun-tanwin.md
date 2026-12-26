# Nūn Sākinah & Tanwīn (أحكام النون الساكنة والتنوين)

Tilawa integrates the four Nūn Sākinah and Tanwīn rules directly into the unified session, position, and checker event stream (schema v1), across both TypeScript (`@tilawa/core`) and Flutter (`tilawa_sdk`).

## Rules

| Rule ID | Arabic Rule | Trigger Letters | Expected Ghunnah |
| --- | --- | --- | --- |
| `izhar_halqi` | إظهار حلقي | `ء هـ ع ح غ خ` | `0` counts |
| `idgham_ghunnah` | إدغام بغنة | `ي ن م و` (cross-word) | `2` counts |
| `idgham_no_ghunnah` | إدغام بلا غنة | `ل ر` (cross-word) | `0` counts |
| `idgham_exception_same_word` | إظهار مطلق | `نْ` before `ي`/`و` inside one word (e.g. `دُنْيَا`, `بُنْيَان`) | `0` counts |
| `iqlab` | إقلاب | `ب` | `2` counts |
| `ikhfa_haqiqi` | إخفاء حقيقي | Remaining 15 letters (`ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك`) | `2` counts |
| `unknown` | غير محدد | Missing/partial diacritics or missing next word | `null` (non-blocking fallback) |

## Policy

Set `policy.tajweed.nunSakinahTanwin` on `startFreeRecitation` or `startMemorization`:
- `"off"` (default): no tajweed span annotations.
- `"warn"`: attaches `tajweedSpans` to locked `PositionEvent`s and `tajweed` metadata to `ghunna` `CheckerEvent`s.
- `"enforce"`: enables `ghunna` verification on Nūn Sākinah & Tanwīn spans alongside memorization checks.

All audio processing and inference remain on-device by default.

## Cross-SDK Parity Fixtures

Shared fixtures live in `fixtures/tajweed-nun-tanwin/`:
- `rules-corpus.json`: rule classification cases including the same-word exception and `unknown` fallback.
- `session-events.json`: golden session event stream verified by both `packages/tilawa-core/test/tajweed-nun-tanwin.test.ts` and `packages/tilawa-flutter/test/tajweed_parity_test.dart`.
