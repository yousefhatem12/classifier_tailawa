# Tilawa — Quran Recitation & Tajweed Classifier

> **On-device Quran recitation tracking, memorization checking, and integrated Nūn Sākinah & Tanwīn (أحكام النون الساكنة والتنوين) classification.**  
> Runs 100% locally in the **Browser**, **Node.js**, **React Native**, **Flutter**, **iOS**, and **Android** — no server, no API key, audio never leaves the device.

[![Repo](https://img.shields.io/badge/GitHub-classifier__tailawa-181717?logo=github)](https://github.com/yousefhatem12/classifier_tailawa)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![TypeScript SDK](https://img.shields.io/badge/@tilawa/core-3.0.0-3178C6?logo=typescript&logoColor=white)](packages/tilawa-core/package.json)
[![Flutter SDK](https://img.shields.io/badge/Flutter-tilawa__sdk-02569B?logo=flutter&logoColor=white)](packages/tilawa-flutter/pubspec.yaml)

---

> [!IMPORTANT]
> **Tilawa v6 (`@tilawa/core` 3.0)** ships a compact **41.7 MB** Lite model set (`tilawa-v6-lite-int8` 25.7 MB + `tilawa-v6-verifier-int8` 13.7 MB + packed Hafs reference `ref-v6-45` 2.3 MB).
>
> - **Real learners (`help-eval`, 388 clips, declared mode):** **93.3%** precision (387/388 clips locked)
> - **Phone-degraded planted mistakes (`lab-exam`, 427 min):** **83.5%** recall with **0.082** false warnings per 5 min at **16.2× real-time** on 1 CPU thread
> - **Continuous clean recitation (560 min):** **0.063** false warnings per 5 min

---

## ✨ What's Included

- **Word-by-Word Tracking** — Follows free recitation or a declared passage in real time (`acquiring`, `locked`, `ambiguous`, `lost`).
- **Memorization Mistake Detection** — Detects `wrong_word`, `omitted_word`, `added_word`, and `skipped_passage`, including self-corrections (`suspected` → `resolved`).
- **Integrated Nūn Sākinah & Tanwīn Rules** — Built directly into the unified session, position, and checker event stream across **TypeScript** and **Flutter** (not a separate engine).
- **Pronunciation Mode** — Opt-in acoustic verification for *makhārij*, *ḥarakāt*, *shadda*, *madd*, and *tajweed* (`tafkheem`, `ghunna`, `qalqalah`).

---

## 📖 Nūn Sākinah & Tanwīn Support

Enable via `SessionPolicy.tajweed.nunSakinahTanwin` (`"off"` | `"warn"` | `"enforce"`):

| Rule | Arabic | Trigger Letters | Expected Ghunnah |
|---|---|---|---|
| `izhar_halqi` | إظهار حلقي | `ء هـ ع ح غ خ` | `0` counts |
| `idgham_ghunnah` | إدغام بغنة | `ي ن م و` (cross-word) | `2` counts |
| `idgham_no_ghunnah` | إدغام بلا غنة | `ل ر` (cross-word) | `0` counts |
| `idgham_exception_same_word` | إظهار مطلق | `نْ` before `ي`/`و` in one word (`دُنْيَا`, `بُنْيَان`) | `0` counts |
| `iqlab` | إقلاب | `ب` | `2` counts |
| `ikhfa_haqiqi` | إخفاء حقيقي | `ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك` | `2` counts |
| `unknown` | غير محدد | Missing/partial diacritics or end-of-context | `null` (safe fallback) |

See [docs/tajweed-nun-tanwin.md](docs/tajweed-nun-tanwin.md) and shared parity fixtures in [fixtures/tajweed-nun-tanwin/](fixtures/tajweed-nun-tanwin/).

---

## 📦 Install from This Repo

### Flutter (`tilawa_sdk`)

Add directly to your app's `pubspec.yaml`:

```yaml
dependencies:
  tilawa_sdk:
    git:
      url: https://github.com/yousefhatem12/classifier_tailawa.git
      path: packages/tilawa-flutter
```

### Web & Node.js (`@tilawa/core`)

Build a local `.tgz` package or install from a release:

```bash
cd packages/tilawa-core
npm ci && npm run build && npm pack
# Produces tilawa-core-3.0.0.tgz — install in your project:
npm install ./tilawa-core-3.0.0.tgz onnxruntime-web   # browser
npm install ./tilawa-core-3.0.0.tgz onnxruntime-node  # Node.js
```

`onnxruntime-web` ≥ 1.19, `onnxruntime-node` ≥ 1.20, Node ≥ 20.12.

<details>
<summary>Other native SDKs (iOS, macOS, Android)</summary>

- **iOS and macOS:** add `https://github.com/yousefhatem12/classifier_tailawa.git` in Swift Package Manager, product `Tilawa` ([Swift SDK](packages/tilawa-swift/README.md)).
- **Android:** see [packages/tilawa-android](packages/tilawa-android/README.md).

</details>

In the browser, `onnxruntime-web`'s `.wasm` files load from `https://tilawa.dev/v6/runtime/ort/<your onnxruntime-web version>/` by default. For any other version, pass `wasmPaths` or [self-host](docs/self-hosting.md).

---

## 🌐 Browser Quickstart (with Tajweed Policy)

```ts
import { createTilawa } from "@tilawa/core/web";

// Downloads the v6 Lite stream, verifier, and Quran reference once, then serves them from the Cache API.
const tilawa = await createTilawa({ onProgress: (p) => (bar.value = p.fraction) });

const session = tilawa.startFreeRecitation({
  tajweed: { nunSakinahTanwin: "warn" }, // "off" | "warn" | "enforce"
});

session.subscribe((e) => {
  if (e.type === "position" && e.observed[0]) {
    highlight(e.observed[0].word, e.tajweedSpans);
  }
  if (e.type === "checker" && e.state === "confirmed") {
    mark(e.location, e.errorClass, e.tajweed);
  }
});

const mic = await tilawa.listen(session); // microphone → session
// …
await mic.stop();                         // stops the tracks, then ends the session
console.log(session.mistakes());
await tilawa.dispose();                   // releases the ONNX sessions
```

`listen()` needs a secure context (https or localhost). If it can't open the microphone it rejects with a `MicrophoneError` whose `reason` is `"denied"`, `"unavailable"` or `"insecure-context"`.

### A declared passage

When the app knows what the reciter is about to read, for example a page on screen, start a memorization session for it:

```ts
const session = tilawa.startMemorization(
  { surah: 18, fromAyah: 60, toAyah: 70 },
  { confirm: { after: "next-word" } }, // confirm a mistake once the next word starts (default: 2.5 s after it)
);
```

Cross-surah ranges are also supported via `{ from: { surah, ayah }, to: { surah, ayah } }`. Reading on past `toAyah` is still followed: call `end()` at the passage's end if that's where the session should stop.

## Node

```ts
import { createTilawa, readWav } from "@tilawa/core/node";

const tilawa = await createTilawa(); // models cached in ~/.cache/tilawa; ref-v6-45 ships in the package
const session = tilawa.startMemorization({ surah: 1, fromAyah: 1, toAyah: 7 });
session.subscribe((e) => {
  if (e.type === "checker" && e.state === "confirmed") console.log(e.errorClass, e.location);
});

const { samples, sampleRate } = await readWav("take.wav");
for (let i = 0; i < samples.length; i += 4800) session.pushAudio(samples.subarray(i, i + 4800), sampleRate);
await session.end();
console.log(session.mistakes());
await tilawa.dispose();
```

`pushAudio` takes audio at any sample rate. Calls run one at a time in call order, so a capture callback doesn't need to await them. Use `modelDir` to load a local v6 directory (`manifest.json`, `model.onnx`, `verifier.onnx`, `verifier-manifest.json`), or `cacheDir` to put downloads somewhere else.

## Events

The event schema is versioned (`v: 1`). Every session sends three kinds of event:

- **`capabilities`** comes first. It lists which error classes the model supports, and carries `modelVersion`, `modelRelease`, `referenceVersion` (`"ref-v6-45"`), `sdkVersion`, `modelSha256`, `tier` (`"lite"`), and `backend`.
- **`position`**: where the reciter is. `observed` lists candidates, best first, each with a `word` (`{surah, ayah, word}`, 1-based word index), a `span`, and a `confidence`. `state` is `acquiring`, `locked`, `ambiguous`, or `lost`. In memorization sessions `expected` is the passage word the reciter should be on.
- **`checker`**: a possible mistake, with an `id` that stays the same across its states. Each one goes `suspected` → `confirmed`, or `resolved` (a self-correction), or `uncertain` (the audio was too unclear to judge). It carries `errorClass`, `location`, and the `expected`/`observed` phonemes in `tilawa-hafs-v6-45`.

`timeMs` on `position` and `checker` events is the session audio clock: ms of 16 kHz audio delivered since the first sample. `session.now()` reads the same clock. `ayahsRecited(events)` gives the ayahs recited, in order.

## Sessions

- A session is one take. `end()` drains the audio and decides every open mistake. It is idempotent, and after it starts `pushAudio` rejects with `SessionEndedError`. To start again, start a new session.
- `dispose()` drops a session's subscribers and buffers. `tilawa.dispose()` disposes every session and releases both ONNX sessions.
- Policy: `confirm` (`{ after: "delay", ms }` or `{ after: "next-word" }`), `minConfidence` (default 0.6), `countSelfCorrections` (default false), and `pronunciation` (off by default).
- **Pronunciation Mode**: `pronunciation: true`, or `{ classes: [...] }` for chosen rules, also checks aligned words for makharij, harakat, shadda, madd, and tajweed (`tafkheem`, `ghunna`, `qalqalah`) using the v6 acoustic verifier and prosodic hold heads.

## Models and hosting

| Component | Model | Size | Purpose |
|---|---|---|---|
| Stream (`lite`) | `tilawa-v6-lite-int8@2` | 25.7 MB | Live streaming phoneme, VAD, prosody-hold, and signal-quality encoder |
| Verifier | `tilawa-v6-verifier-int8@2` | 13.7 MB | Mandatory local bidirectional acoustic verifier + calibrated confirmation gate |
| Reference | `ref-v6-45.json` | 2.3 MB | Losslessly packed Hafs Uthmani phoneme reference (`tilawa-hafs-v6-45`, 45 tokens) |

By default the browser entry loads from `https://tilawa.dev/v6/`: models from `models/<id>/<version>/<file>`, the reference from `reference/ref-v6-45.json`, and the `onnxruntime-web` WASM files from `runtime/ort/<version>/`. Downloads are checked against the SHA-256 digests in the bundled registry.

- **Self-hosting**: mirror that layout (via `web/frontend/scripts/prepare-assets.mjs --set v6`) and pass `assetBase`.
- **Offline**: pass `reference` (import `@tilawa/core/assets/ref-v6-45.json`) and a `model` loaded with `loadWebModel` / `loadNodeModel` (including its `verifier` and `gate`).

Load failures reject `createTilawa` with `TilawaLoadError` (`stage`: `model` or `reference`), `ModelIntegrityError`, or `ModelBudgetError`. Pass `signal` to cancel a download.

## Telemetry

`createTilawa` sends the Tilawa team anonymous usage counts: sessions started, their length in recited time, the app's id, the SDK and model versions, and load and inference errors, with a random install id. Never audio, words, or Quran positions. To turn it off:

```ts
createTilawa({ telemetry: false }); // or TILAWA_TELEMETRY=0 on Node
```

Test runners and CI never send. See [telemetry](https://github.com/yazinsai/tilawa/blob/main/docs/telemetry.md).

## Packages

| Import | What |
|---|---|
| `@tilawa/core` | Runtime-neutral engine: `createEngine`, `createV6StreamListener`, `createV6Verifier`, `evaluateV6Gate`, event types, `loadReferenceIndex`, `MODEL_REGISTRY`, `ayahsRecited`, errors |
| `@tilawa/core/web` | `createTilawa`, `prepareMicrophone`, `loadWebModel`, `startMicrophone`, `cacheStorage`, `decodeWav` |
| `@tilawa/core/node` | `createTilawa`, `loadNodeModel`, `loadNodeTier`, `fsStorage`, `readWav` |
| `@tilawa/core/react-native` | `createTilawa`, `loadNativeModel` |
| `@tilawa/core/report` | Opt-in problem reports, sent to your endpoint or to the Tilawa team |
| `@tilawa/core/assets/*.json` | `ref-v6-45.json`, `phrases-v1.json` |

## Documentation

- [Nūn Sākinah & Tanwīn Rules](docs/tajweed-nun-tanwin.md)
- [Quickstart](docs/quickstart.md)
- [API reference](docs/api.md)
- [Support matrix](docs/support.md)
- [Self-hosting and offline use](docs/self-hosting.md)
- [Reporting](docs/reporting.md)
- [Telemetry](docs/telemetry.md)
- [Upgrading from 2.x to 3.0](docs/migration-2.x-to-3.0.md)
- [Model card](docs/model-card.md)

## Licence and credits

The SDK code and Tilawa v6 weights (`tilawa-v6-lite-int8@2` and `tilawa-v6-verifier-int8@2`) are released under the [MIT license](LICENSE). Include the license and retain applicable third-party notices when redistributing them. The Quran text in `ref-v6-45.json` is derived from the **Tanzil** Uthmani Quran text (CC-BY-3.0, `https://tanzil.net`). Full notices and training dataset credits: [NOTICE.md](https://github.com/yazinsai/tilawa/blob/main/NOTICE.md).

## This repository

- `packages/tilawa-core/`: the published SDK (`@tilawa/core`). `src/engine/` and `src/runtime/` are copied from `packages/core/` and `packages/sdk/` at a pinned commit by `scripts/sync-engine.mjs`.
- `packages/core/`, `packages/sdk/`: the research engine and runtime, with the lab (`tools/lab.py`, `modal/`).
- `web/`: a small web demo, the SDK's end-to-end check. The tilawa.dev site is in a separate repository.
