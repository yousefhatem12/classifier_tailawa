import type { TajweedNunSakinahRule, TajweedSpan, WordRef } from "./events.js";

/**
 * Exact letter sets for الأحكام الأربعة للنون الساكنة والتنوين (Hafs 'an 'Asim):
 * - Iẓhār Ḥalqī: ء، هـ، ع، ح، غ، خ (no extra 2-count ghunnah)
 * - Idghām with ghunnah: ي، ن، م، و across word boundaries (2-count ghunnah)
 * - Idghām without ghunnah: ل، ر across word boundaries (0 ghunnah)
 * - Idghām same-word exception: intra-word نْ before ي/و (e.g. دنيا، بنيان) -> clear / non-merged (0 ghunnah)
 * - Iqlāb: ب -> mīm transition + 2-count ghunnah
 * - Ikhfāʾ Ḥaqīqī: remaining 15 letters -> concealed + 2-count ghunnah
 */
export const IZHAR_HALQI_LETTERS = new Set<string>(["ء", "أ", "إ", "آ", "ؤ", "ئ", "ٱ", "ه", "ع", "ح", "غ", "خ"]);
export const IDGHAM_GHUNNAH_LETTERS = new Set<string>(["ي", "ى", "ن", "م", "و"]);
export const IDGHAM_NO_GHUNNAH_LETTERS = new Set<string>(["ل", "ر"]);
export const IQLAB_LETTERS = new Set<string>(["ب"]);
export const IKHFA_HAQIQI_LETTERS = new Set<string>([
  "ت",
  "ث",
  "ج",
  "د",
  "ذ",
  "ز",
  "س",
  "ش",
  "ص",
  "ض",
  "ط",
  "ظ",
  "ف",
  "ق",
  "ك",
]);

const TANWIN_MARKS = new Set<string>([
  "\u064B", // fathatan ً
  "\u064C", // dammatan ٌ
  "\u064D", // kasratan ٍ
  "\u06F0", // extended Arabic-Indic 0 (not tanwin)
  "\u08F0", // open fathatan
  "\u08F1", // open dammatan
  "\u08F2", // open kasratan
]);
TANWIN_MARKS.delete("\u06F0");

const SUKUN_MARKS = new Set<string>([
  "\u0652", // sukun ْ
  "\u06E1", // Uthmani small high dotless head of khah (sukun in Uthmani mushaf)
]);

const VOWEL_OR_SHADDA_MARKS = new Set<string>([
  "\u064E", // fatha َ
  "\u064F", // damma ُ
  "\u0650", // kasra ِ
  "\u0651", // shadda ّ
  "\u0670", // superscript alef ٰ
]);

const SMALL_HIGH_MEEM_IQLAB = new Set<string>([
  "\u06E2", // small high meem isolated ۢ
  "\u06ED", // small low meem ۭ
]);

const DIACRITIC_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED\u08F0-\u08F2]/;
const ARABIC_BASE_RE = /[\u0621-\u064A\u0671]/;

/** Normalize Uthmani/Quranic variants to canonical base letters for rule lookup. */
function normalizeBaseLetter(ch: string): string {
  if (ch === "ٱ" || ch === "أ" || ch === "إ" || ch === "آ" || ch === "ؤ" || ch === "ئ") return "ء";
  if (ch === "ى") return "ي";
  if (ch === "ة") return "ت";
  return ch;
}

/**
 * Classifies the following Arabic base letter into one of the four Nūn Sākinah & Tanwīn rules.
 * Returns `unknown` if the letter is not a recognized Arabic consonant/hamza.
 */
export function classifyFollowingLetter(
  nextBaseLetter: string,
  boundary: "intra_word" | "cross_word",
): { rule: TajweedNunSakinahRule; expectedGhunnahCounts: 0 | 2 | null } {
  const normalized = normalizeBaseLetter(nextBaseLetter);
  if (IZHAR_HALQI_LETTERS.has(nextBaseLetter) || IZHAR_HALQI_LETTERS.has(normalized)) {
    return { rule: "izhar_halqi", expectedGhunnahCounts: 0 };
  }
  if (IQLAB_LETTERS.has(normalized)) {
    return { rule: "iqlab", expectedGhunnahCounts: 2 };
  }
  if (IDGHAM_GHUNNAH_LETTERS.has(normalized)) {
    if (boundary === "intra_word" && (normalized === "ي" || normalized === "و")) {
      return { rule: "idgham_exception_same_word", expectedGhunnahCounts: 0 };
    }
    return { rule: "idgham_ghunnah", expectedGhunnahCounts: 2 };
  }
  if (IDGHAM_NO_GHUNNAH_LETTERS.has(normalized)) {
    return { rule: "idgham_no_ghunnah", expectedGhunnahCounts: 0 };
  }
  if (IKHFA_HAQIQI_LETTERS.has(normalized)) {
    return { rule: "ikhfa_haqiqi", expectedGhunnahCounts: 2 };
  }
  return { rule: "unknown", expectedGhunnahCounts: null };
}

function firstBaseLetter(word: string): string | null {
  for (const ch of word) {
    if (ARABIC_BASE_RE.test(ch)) return ch;
  }
  return null;
}

interface ParsedChar {
  base: string;
  marks: string[];
}

function parseArabicLetters(word: string): ParsedChar[] {
  const out: ParsedChar[] = [];
  for (const ch of word) {
    if (ARABIC_BASE_RE.test(ch)) {
      out.push({ base: ch, marks: [] });
    } else if (DIACRITIC_RE.test(ch) && out.length > 0) {
      out[out.length - 1].marks.push(ch);
    }
  }
  return out;
}

function hasAnyDiacritic(word: string): boolean {
  return DIACRITIC_RE.test(word);
}

/**
 * Extracts all Nūn Sākinah and Tanwīn spans for a word at `index` in `words`.
 * Handles:
 * - Intra-word `نْ` (or Uthmani bare `ن` when the word has diacritics, or `نۢ` iqlab) followed by another letter
 * - Word-final `نْ` (or Uthmani bare `ن` when the word has diacritics) followed by `words[index + 1]`
 * - Word-final tanwīn (`ً`, `ٌ`, `ٍ`) followed by `words[index + 1]`
 * - Explicit `unknown` fallback when diacritics are missing/partial or next word is absent.
 */
export function extractNunTanwinSpansAt(
  words: readonly string[],
  refs: readonly WordRef[],
  index: number,
): TajweedSpan[] {
  const word = words[index];
  const ref = refs[index];
  if (!word || !ref) return [];

  const letters = parseArabicLetters(word);
  if (letters.length === 0) return [];

  const wordHasDiacritics = hasAnyDiacritic(word);
  const nextWord = index + 1 < words.length ? words[index + 1] : undefined;
  const nextRef = index + 1 < refs.length ? refs[index + 1] : undefined;
  const nextBase = nextWord ? firstBaseLetter(nextWord) : null;

  const spans: TajweedSpan[] = [];

  for (let i = 0; i < letters.length; i++) {
    const item = letters[i];
    const isLastBase = i === letters.length - 1;
    // Also treat trailing silent alif after fathatan (e.g. عَلِيمًا) as tanwīn on the preceding or alif letter.
    const hasTanwin = item.marks.some((m) => TANWIN_MARKS.has(m));
    const hasSukun = item.marks.some((m) => SUKUN_MARKS.has(m));
    const hasVowelOrShadda = item.marks.some((m) => VOWEL_OR_SHADDA_MARKS.has(m));
    const hasIqlabMeem = item.marks.some((m) => SMALL_HIGH_MEEM_IQLAB.has(m));

    if (hasTanwin) {
      if (!nextBase || !nextRef) {
        spans.push({
          rule: "unknown",
          start: ref,
          end: ref,
          boundary: "cross_word",
          expectedGhunnahCounts: null,
          text: word,
          fallbackReason: "missing_next_word",
        });
      } else {
        const cls = classifyFollowingLetter(nextBase, "cross_word");
        spans.push({
          rule: cls.rule,
          start: ref,
          end: nextRef,
          boundary: "cross_word",
          expectedGhunnahCounts: cls.expectedGhunnahCounts,
          text: `${word} ${nextWord}`,
        });
      }
      continue;
    }

    if (item.base !== "ن") continue;

    // Missing/partial diacritics: bare `ن` with no marks on a word that has no diacritics at all.
    if (!wordHasDiacritics) {
      spans.push({
        rule: "unknown",
        start: ref,
        end: isLastBase && nextRef ? nextRef : ref,
        boundary: isLastBase ? "cross_word" : "intra_word",
        expectedGhunnahCounts: null,
        text: isLastBase && nextWord ? `${word} ${nextWord}` : word,
        fallbackReason: "missing_diacritics",
      });
      continue;
    }

    // In Uthmani script, assimilated/concealed nūn sākinah is often written without sukūn (bare ن with 0 vowel/shadda marks).
    const isNunSakinah = hasSukun || hasIqlabMeem || (!hasVowelOrShadda && item.marks.length === 0);
    if (!isNunSakinah) continue;

    if (!isLastBase) {
      const following = letters[i + 1].base;
      const cls = classifyFollowingLetter(following, "intra_word");
      spans.push({
        rule: cls.rule,
        start: ref,
        end: ref,
        boundary: "intra_word",
        expectedGhunnahCounts: cls.expectedGhunnahCounts,
        text: word,
      });
    } else if (!nextBase || !nextRef) {
      spans.push({
        rule: "unknown",
        start: ref,
        end: ref,
        boundary: "cross_word",
        expectedGhunnahCounts: null,
        text: word,
        fallbackReason: "missing_next_word",
      });
    } else {
      const cls = classifyFollowingLetter(nextBase, "cross_word");
      spans.push({
        rule: cls.rule,
        start: ref,
        end: nextRef,
        boundary: "cross_word",
        expectedGhunnahCounts: cls.expectedGhunnahCounts,
        text: `${word} ${nextWord}`,
      });
    }
  }

  return spans;
}

/** Extracts all Nūn Sākinah & Tanwīn spans across an ordered sequence of words and their WordRefs. */
export function extractNunTanwinSpans(words: readonly string[], refs: readonly WordRef[]): TajweedSpan[] {
  const out: TajweedSpan[] = [];
  for (let i = 0; i < words.length; i++) {
    out.push(...extractNunTanwinSpansAt(words, refs, i));
  }
  return out;
}
