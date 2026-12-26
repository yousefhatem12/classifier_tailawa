import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  IDGHAM_GHUNNAH_LETTERS,
  IDGHAM_NO_GHUNNAH_LETTERS,
  IKHFA_HAQIQI_LETTERS,
  IQLAB_LETTERS,
  IZHAR_HALQI_LETTERS,
  classifyFollowingLetter,
  extractNunTanwinSpans,
  type EngineEvent,
  type TajweedSpan,
  type WordRef,
} from "../src/index.js";
import { resolvePolicy } from "../src/session.js";

const fixturesDir = join(import.meta.dirname, "../../../fixtures/tajweed-nun-tanwin");

describe("tajweed nun sakinah & tanwin rules", () => {
  it("encodes exact Arabic letter sets for all four rules", () => {
    for (const ch of ["ء", "ه", "ع", "ح", "غ", "خ"]) {
      expect(IZHAR_HALQI_LETTERS.has(ch)).toBe(true);
      expect(classifyFollowingLetter(ch, "cross_word")).toEqual({ rule: "izhar_halqi", expectedGhunnahCounts: 0 });
    }
    for (const ch of ["ي", "ن", "م", "و"]) {
      expect(IDGHAM_GHUNNAH_LETTERS.has(ch)).toBe(true);
      expect(classifyFollowingLetter(ch, "cross_word")).toEqual({ rule: "idgham_ghunnah", expectedGhunnahCounts: 2 });
    }
    for (const ch of ["ل", "ر"]) {
      expect(IDGHAM_NO_GHUNNAH_LETTERS.has(ch)).toBe(true);
      expect(classifyFollowingLetter(ch, "cross_word")).toEqual({ rule: "idgham_no_ghunnah", expectedGhunnahCounts: 0 });
    }
    expect(IQLAB_LETTERS.size).toBe(1);
    expect(classifyFollowingLetter("ب", "cross_word")).toEqual({ rule: "iqlab", expectedGhunnahCounts: 2 });
    expect(classifyFollowingLetter("ب", "intra_word")).toEqual({ rule: "iqlab", expectedGhunnahCounts: 2 });

    const ikhfa = ["ت", "ث", "ج", "د", "ذ", "ز", "س", "ش", "ص", "ض", "ط", "ظ", "ف", "ق", "ك"];
    expect(IKHFA_HAQIQI_LETTERS.size).toBe(15);
    for (const ch of ikhfa) {
      expect(IKHFA_HAQIQI_LETTERS.has(ch)).toBe(true);
      expect(classifyFollowingLetter(ch, "cross_word")).toEqual({ rule: "ikhfa_haqiqi", expectedGhunnahCounts: 2 });
    }
  });

  it("handles same-word idgham exception (دنيا، بنيان، قنوان، صنوان)", () => {
    const words = ["الدُّنْيَا", "بُنْيَانٌ", "قِنْوَانٌ", "صِنْوَانٌ"];
    const refs: WordRef[] = words.map((_, i) => ({ surah: 1, ayah: 1, word: i + 1 }));
    const spans = extractNunTanwinSpans(words, refs);
    const exceptions = spans.filter((s) => s.rule === "idgham_exception_same_word");
    expect(exceptions.length).toBe(4);
    for (const s of exceptions) {
      expect(s.boundary).toBe("intra_word");
      expect(s.expectedGhunnahCounts).toBe(0);
    }
  });

  it("resolves SessionPolicy.tajweed.nunSakinahTanwin with off default", () => {
    expect(resolvePolicy({}, 40).tajweed).toEqual({ nunSakinahTanwin: "off" });
    expect(resolvePolicy({ tajweed: { nunSakinahTanwin: "warn" } }, 40).tajweed).toEqual({ nunSakinahTanwin: "warn" });
    expect(resolvePolicy({ tajweed: { nunSakinahTanwin: "enforce" } }, 40).tajweed).toEqual({ nunSakinahTanwin: "enforce" });
  });

  it("matches golden rules corpus including same-word exception and unknown fallback", () => {
    const corpus = JSON.parse(readFileSync(join(fixturesDir, "rules-corpus.json"), "utf8")) as {
      cases: Array<{
        id: string;
        words: string[];
        refs: WordRef[];
        expected: Partial<TajweedSpan>[];
      }>;
    };

    for (const c of corpus.cases) {
      const actual = extractNunTanwinSpans(c.words, c.refs);
      expect(actual.length, c.id).toBe(c.expected.length);
      for (let i = 0; i < c.expected.length; i++) {
        expect(actual[i], `${c.id}[${i}]`).toMatchObject(c.expected[i]);
      }
    }
  });

  it("replays golden session event stream with unified position + checker + self-correction", () => {
    const fixture = JSON.parse(readFileSync(join(fixturesDir, "session-events.json"), "utf8")) as {
      events: EngineEvent[];
    };

    const pos = fixture.events.find((e) => e.type === "position");
    expect(pos?.type === "position" && pos.tajweedSpans?.[0]?.rule).toBe("idgham_no_ghunnah");

    const latest = new Map<string, Extract<EngineEvent, { type: "checker" }>>();
    for (const e of fixture.events) {
      if (e.type === "checker") latest.set(e.id, e);
    }
    expect(latest.get("tajweed-1")?.state).toBe("resolved");
    expect(latest.get("tajweed-2")?.state).toBe("confirmed");
  });
});
