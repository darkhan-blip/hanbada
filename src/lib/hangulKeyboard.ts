/**
 * Standard Korean 2-Beolsik (두벌식) keyboard layout + Hangul Jamo composition engine.
 * Lets users visualize QWERTY -> Hangul mappings in real time AND type directly via virtual keys.
 */

export interface KeyDef {
  code: string; // KeyboardEvent.code (e.g. 'KeyQ')
  qwerty: string;
  normal: string;
  shift?: string;
  kind: 'consonant' | 'vowel';
}

export const TWO_BEOLSIK_ROWS: KeyDef[][] = [
  [
    { code: 'KeyQ', qwerty: 'Q', normal: 'ㅂ', shift: 'ㅃ', kind: 'consonant' },
    { code: 'KeyW', qwerty: 'W', normal: 'ㅈ', shift: 'ㅉ', kind: 'consonant' },
    { code: 'KeyE', qwerty: 'E', normal: 'ㄷ', shift: 'ㄸ', kind: 'consonant' },
    { code: 'KeyR', qwerty: 'R', normal: 'ㄱ', shift: 'ㄲ', kind: 'consonant' },
    { code: 'KeyT', qwerty: 'T', normal: 'ㅅ', shift: 'ㅆ', kind: 'consonant' },
    { code: 'KeyY', qwerty: 'Y', normal: 'ㅛ', kind: 'vowel' },
    { code: 'KeyU', qwerty: 'U', normal: 'ㅕ', kind: 'vowel' },
    { code: 'KeyI', qwerty: 'I', normal: 'ㅑ', kind: 'vowel' },
    { code: 'KeyO', qwerty: 'O', normal: 'ㅐ', shift: 'ㅒ', kind: 'vowel' },
    { code: 'KeyP', qwerty: 'P', normal: 'ㅔ', shift: 'ㅖ', kind: 'vowel' },
  ],
  [
    { code: 'KeyA', qwerty: 'A', normal: 'ㅁ', kind: 'consonant' },
    { code: 'KeyS', qwerty: 'S', normal: 'ㄴ', kind: 'consonant' },
    { code: 'KeyD', qwerty: 'D', normal: 'ㅇ', kind: 'consonant' },
    { code: 'KeyF', qwerty: 'F', normal: 'ㄹ', kind: 'consonant' },
    { code: 'KeyG', qwerty: 'G', normal: 'ㅎ', kind: 'consonant' },
    { code: 'KeyH', qwerty: 'H', normal: 'ㅗ', kind: 'vowel' },
    { code: 'KeyJ', qwerty: 'J', normal: 'ㅓ', kind: 'vowel' },
    { code: 'KeyK', qwerty: 'K', normal: 'ㅏ', kind: 'vowel' },
    { code: 'KeyL', qwerty: 'L', normal: 'ㅣ', kind: 'vowel' },
  ],
  [
    { code: 'KeyZ', qwerty: 'Z', normal: 'ㅋ', kind: 'consonant' },
    { code: 'KeyX', qwerty: 'X', normal: 'ㅌ', kind: 'consonant' },
    { code: 'KeyC', qwerty: 'C', normal: 'ㅊ', kind: 'consonant' },
    { code: 'KeyV', qwerty: 'V', normal: 'ㅍ', kind: 'consonant' },
    { code: 'KeyB', qwerty: 'B', normal: 'ㅠ', kind: 'vowel' },
    { code: 'KeyN', qwerty: 'N', normal: 'ㅜ', kind: 'vowel' },
    { code: 'KeyM', qwerty: 'M', normal: 'ㅡ', kind: 'vowel' },
  ],
];

const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

const COMPOUND_VOWEL: Record<string, string> = {
  'ㅗㅏ': 'ㅘ',
  'ㅗㅐ': 'ㅙ',
  'ㅗㅣ': 'ㅚ',
  'ㅜㅓ': 'ㅝ',
  'ㅜㅔ': 'ㅞ',
  'ㅜㅣ': 'ㅟ',
  'ㅡㅣ': 'ㅢ',
};

const SPLIT_VOWEL: Record<string, [string, string]> = {
  'ㅘ': ['ㅗ', 'ㅏ'],
  'ㅙ': ['ㅗ', 'ㅐ'],
  'ㅚ': ['ㅗ', 'ㅣ'],
  'ㅝ': ['ㅜ', 'ㅓ'],
  'ㅞ': ['ㅜ', 'ㅔ'],
  'ㅟ': ['ㅜ', 'ㅣ'],
  'ㅢ': ['ㅡ', 'ㅣ'],
};

const COMPOUND_JONG: Record<string, string> = {
  'ㄱㅅ': 'ㄳ',
  'ㄴㅈ': 'ㄵ',
  'ㄴㅎ': 'ㄶ',
  'ㄹㄱ': 'ㄺ',
  'ㄹㅁ': 'ㄻ',
  'ㄹㅂ': 'ㄼ',
  'ㄹㅅ': 'ㄽ',
  'ㄹㅌ': 'ㄾ',
  'ㄹㅍ': 'ㄿ',
  'ㄹㅎ': 'ㅀ',
  'ㅂㅅ': 'ㅄ',
};

const SPLIT_JONG: Record<string, [string, string]> = {
  'ㄳ': ['ㄱ', 'ㅅ'],
  'ㄵ': ['ㄴ', 'ㅈ'],
  'ㄶ': ['ㄴ', 'ㅎ'],
  'ㄺ': ['ㄹ', 'ㄱ'],
  'ㄻ': ['ㄹ', 'ㅁ'],
  'ㄼ': ['ㄹ', 'ㅂ'],
  'ㄽ': ['ㄹ', 'ㅅ'],
  'ㄾ': ['ㄹ', 'ㅌ'],
  'ㄿ': ['ㄹ', 'ㅍ'],
  'ㅀ': ['ㄹ', 'ㅎ'],
  'ㅄ': ['ㅂ', 'ㅅ'],
};

function isHangulSyllable(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 0xac00 && code <= 0xd7a3;
}

function composeSyllable(choIdx: number, jungIdx: number, jongIdx = 0): string {
  return String.fromCharCode(0xac00 + choIdx * 588 + jungIdx * 28 + jongIdx);
}

function decomposeSyllable(ch: string): [number, number, number] {
  const code = ch.charCodeAt(0) - 0xac00;
  const cho = Math.floor(code / 588);
  const jung = Math.floor((code % 588) / 28);
  const jong = code % 28;
  return [cho, jung, jong];
}

export function appendJamoToText(text: string, jamo: string): string {
  const isVowel = JUNG.includes(jamo);
  const isConsonant = CHO.includes(jamo);
  if (!isVowel && !isConsonant) return text + jamo;

  if (text.length === 0) return jamo;

  const last = text[text.length - 1];
  const prefix = text.slice(0, -1);

  // Case 1: last char is standalone consonant and incoming is vowel -> form syllable
  if (isVowel && CHO.includes(last)) {
    return prefix + composeSyllable(CHO.indexOf(last), JUNG.indexOf(jamo), 0);
  }

  // Case 2: last char is standalone vowel and incoming vowel forms compound vowel
  if (isVowel && JUNG.includes(last)) {
    const combo = COMPOUND_VOWEL[last + jamo];
    if (combo) return prefix + combo;
    return text + jamo;
  }

  // Case 3: last char is a composed Hangul syllable
  if (isHangulSyllable(last)) {
    const [cho, jung, jong] = decomposeSyllable(last);

    if (isVowel) {
      if (jong === 0) {
        // Combine vowel if compound exists (e.g. 고 + ㅏ -> 과)
        const combo = COMPOUND_VOWEL[JUNG[jung] + jamo];
        if (combo) {
          return prefix + composeSyllable(cho, JUNG.indexOf(combo), 0);
        }
        return text + jamo;
      } else {
        // Move final consonant to next syllable's initial! (e.g. 한 + ㅏ -> 하나)
        const jongChar = JONG[jong];
        if (SPLIT_JONG[jongChar]) {
          const [keepJong, moveCho] = SPLIT_JONG[jongChar];
          const prevSyl = composeSyllable(cho, jung, JONG.indexOf(keepJong));
          const nextSyl = composeSyllable(CHO.indexOf(moveCho), JUNG.indexOf(jamo), 0);
          return prefix + prevSyl + nextSyl;
        }
        const prevSyl = composeSyllable(cho, jung, 0);
        const nextSyl = composeSyllable(CHO.indexOf(jongChar), JUNG.indexOf(jamo), 0);
        return prefix + prevSyl + nextSyl;
      }
    }

    if (isConsonant) {
      if (jong === 0) {
        const jongIdx = JONG.indexOf(jamo);
        if (jongIdx > 0) {
          return prefix + composeSyllable(cho, jung, jongIdx);
        }
        return text + jamo;
      } else {
        const combo = COMPOUND_JONG[JONG[jong] + jamo];
        if (combo) {
          return prefix + composeSyllable(cho, jung, JONG.indexOf(combo));
        }
        return text + jamo;
      }
    }
  }

  return text + jamo;
}

export function backspaceHangulText(text: string): string {
  if (!text) return '';
  const last = text[text.length - 1];
  const prefix = text.slice(0, -1);

  if (!isHangulSyllable(last)) {
    return prefix;
  }

  const [cho, jung, jong] = decomposeSyllable(last);
  if (jong > 0) {
    const jongChar = JONG[jong];
    if (SPLIT_JONG[jongChar]) {
      return prefix + composeSyllable(cho, jung, JONG.indexOf(SPLIT_JONG[jongChar][0]));
    }
    return prefix + composeSyllable(cho, jung, 0);
  }
  const jungChar = JUNG[jung];
  if (SPLIT_VOWEL[jungChar]) {
    return prefix + composeSyllable(cho, JUNG.indexOf(SPLIT_VOWEL[jungChar][0]), 0);
  }
  return appendJamoToText(prefix, CHO[cho]);
}
