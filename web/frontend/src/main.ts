import "../fonts/quran-font.css";
import "./style.css";
import type { CheckerEvent, EngineEvent, TajweedNunSakinahMode, TajweedSpan, WordRef } from "@tilawa/core";
import { createTilawa, prepareMicrophone, type Microphone, type Tilawa } from "@tilawa/core/web";
import { ayahKey, displayIndex, indexQuran, type QuranText } from "./lib/quran-words";

const $ = (id: string) => document.getElementById(id)!;
const toggle = $("toggle") as HTMLButtonElement;

let engine: Promise<[Tilawa, QuranText]> | null = null;
let mic: Microphone | null = null;

function load() {
  engine ??= Promise.all([
    createTilawa({
      assetBase: new URL("/v6/", location.href).href, // dist/v6, from scripts/prepare-assets.mjs
      onProgress: (p) => status(`Loading ${p.stage}: ${Math.round(p.fraction * 100)}%`),
    }),
    fetch("/quran.json").then((r) => r.json()).then(indexQuran),
  ]);
  engine.catch(() => (engine = null));
  return engine;
}

const status = (text: string) => ($("status").textContent = text);

const RULE_LABELS: Record<TajweedSpan["rule"], string> = {
  izhar_halqi: "Iẓhār Ḥalqī",
  idgham_ghunnah: "Idghām (Ghunnah)",
  idgham_no_ghunnah: "Idghām (No Ghunnah)",
  idgham_exception_same_word: "Idghām Exception (Same Word)",
  iqlab: "Iqlāb",
  ikhfa_haqiqi: "Ikhfāʾ Ḥaqīqī",
  unknown: "Unknown (missing diacritics)",
};

function showWord(quran: QuranText, at: WordRef, tajweedSpans: TajweedSpan[] = []) {
  const ayah = quran.get(ayahKey(at.surah, at.ayah));
  if (!ayah) return;
  const el = $("ayah");
  const ref = ayahKey(at.surah, at.ayah);
  if (el.dataset.ref !== ref) {
    el.dataset.ref = ref;
    $("ref").textContent = `${ayah.surahNameEn} ${ref}`;
    el.replaceChildren(...ayah.words.flatMap((w) => [Object.assign(document.createElement("span"), { textContent: w }), " "]));
  }
  el.dataset.word = String(at.word);
  const now = displayIndex(at.surah, at.ayah, at.word);
  const tajweedIndices = new Set(
    tajweedSpans.flatMap((s) => [
      displayIndex(s.start.surah, s.start.ayah, s.start.word),
      displayIndex(s.end.surah, s.end.ayah, s.end.word),
    ]),
  );
  [...el.children].forEach((w, i) => {
    w.classList.toggle("now", i === now);
    w.classList.toggle("tajweed-span", tajweedIndices.has(i));
  });
  $("tajweed-note").textContent =
    tajweedSpans.length > 0 ? `Nūn/Tanwīn: ${tajweedSpans.map((s) => RULE_LABELS[s.rule]).join(", ")}` : "";
}

function showMistake(e: CheckerEvent) {
  const { surah, ayah, word } = e.location;
  const existing = document.querySelector(`[data-mistake-id="${CSS.escape(e.id)}"]`);
  if (e.state === "resolved" || e.state === "uncertain") {
    existing?.remove();
    return;
  }
  const li = (existing as HTMLLIElement | null) ?? document.createElement("li");
  li.dataset.mistakeId = e.id;
  const ruleSuffix = e.tajweed ? ` [${RULE_LABELS[e.tajweed.rule]}]` : "";
  li.textContent = `${e.errorClass.replaceAll("_", " ")}${ruleSuffix} at ${surah}:${ayah}, word ${word}`;
  if (!existing) $("mistakes").append(li);
}

async function start() {
  const prepared = prepareMicrophone(); // before any await: iOS only starts audio created during the tap
  try {
    const [tilawa, quran] = await load();
    const nunSakinahTanwin = ($("tajweed-mode") as HTMLSelectElement).value as TajweedNunSakinahMode;
    const session = tilawa.startFreeRecitation({ tajweed: { nunSakinahTanwin } });
    session.subscribe((e: EngineEvent) => {
      if (e.type === "position" && e.state === "locked" && e.observed[0]) {
        showWord(quran, e.observed[0].word, e.tajweedSpans);
      }
      if (e.type === "checker" && (e.state === "confirmed" || e.due || e.state === "resolved" || e.state === "uncertain")) {
        showMistake(e);
      }
    });
    $("mistakes").replaceChildren();
    $("tajweed-note").textContent = "";
    mic = await tilawa.listen(session, { prepared });
    status("Listening");
    toggle.textContent = "Stop";
  } catch (e) {
    prepared.release();
    status(`Couldn't start: ${e instanceof Error ? e.message : e}`);
  }
}

async function stop() {
  await mic?.stop(); // ends the session too
  mic = null;
  status("Stopped");
  toggle.textContent = "Start";
}

toggle.onclick = async () => {
  toggle.disabled = true;
  await (mic ? stop() : start());
  toggle.disabled = false;
};
