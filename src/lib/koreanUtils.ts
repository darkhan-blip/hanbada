import type { PartOfSpeech, ReadingGlossaryEntry, TopikLevel, VocabItem } from '../types';

/**
 * Forgiving Korean answer normalization:
 * trims, collapses multiple spaces, ignores trailing/common punctuation (.,?!~'"()·)
 */
export function normalizeKoreanAnswer(input: string): string {
  return input
    .normalize('NFC')
    .trim()
    .replace(/[.,?!~"'«»()[\]·…:;]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripSpaces(input: string): string {
  return normalizeKoreanAnswer(input).replace(/\s+/g, '');
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export interface AnswerCheckResult {
  status: 'exact' | 'almost' | 'wrong';
  matchedTarget: string;
  note?: string;
}

export function checkKoreanAnswer(userInput: string, expectedList: string[]): AnswerCheckResult {
  const normUser = normalizeKoreanAnswer(userInput);
  const compactUser = stripSpaces(userInput);

  if (!normUser) {
    return { status: 'wrong', matchedTarget: expectedList[0] ?? '' };
  }

  // Exact match after punctuation/whitespace normalization
  for (const target of expectedList) {
    if (normUser === normalizeKoreanAnswer(target)) {
      return { status: 'exact', matchedTarget: target };
    }
  }

  // Spacing-only difference -> still exact with gentle spacing tip
  for (const target of expectedList) {
    if (compactUser === stripSpaces(target)) {
      return {
        status: 'exact',
        matchedTarget: target,
        note: 'Верно! Обратите внимание на расстановку пробелов (띄어쓰기).',
      };
    }
  }

  // Closest target by edit distance for typo forgiveness
  let bestTarget = expectedList[0] ?? '';
  let bestDist = Infinity;
  for (const target of expectedList) {
    const d = levenshtein(compactUser, stripSpaces(target));
    if (d < bestDist) {
      bestDist = d;
      bestTarget = target;
    }
  }

  const targetLen = stripSpaces(bestTarget).length;
  if (targetLen >= 3 && bestDist === 1) {
    return {
      status: 'almost',
      matchedTarget: bestTarget,
      note: 'Почти точно — всего 1 опечатка! Сравните ваш ответ с эталоном.',
    };
  }

  return { status: 'wrong', matchedTarget: bestTarget };
}

export interface DiffSegment {
  char: string;
  type: 'equal' | 'missing' | 'extra';
}

/**
 * Character-by-character LCS diff for Dictation & Typo comparison.
 * - equal: character matches expected
 * - missing: character expected by reference but omitted/wrong in user input
 * - extra: character typed by user that does not belong at this spot
 */
export function computeCharDiff(userRaw: string, expectedRaw: string): DiffSegment[] {
  const u = Array.from(normalizeKoreanAnswer(userRaw));
  const e = Array.from(normalizeKoreanAnswer(expectedRaw));
  const m = u.length;
  const n = e.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (u[i] === e[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const segments: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (u[i] === e[j]) {
      segments.push({ char: e[j], type: 'equal' });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      segments.push({ char: u[i], type: 'extra' });
      i++;
    } else {
      segments.push({ char: e[j], type: 'missing' });
      j++;
    }
  }
  while (i < m) {
    segments.push({ char: u[i++], type: 'extra' });
  }
  while (j < n) {
    segments.push({ char: e[j++], type: 'missing' });
  }

  return segments;
}

export function computeDiffAccuracy(segments: DiffSegment[]): number {
  const expectedCount = segments.filter((s) => s.type === 'equal' || s.type === 'missing').length;
  if (expectedCount === 0) return 0;
  const equalCount = segments.filter((s) => s.type === 'equal').length;
  const extraCount = segments.filter((s) => s.type === 'extra').length;
  return Math.max(0, Math.round(((equalCount - extraCount * 0.35) / expectedCount) * 100));
}

/**
 * Split Korean passage into clean sentences for interactive reader & TTS
 */
export function splitKoreanSentences(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const raw = normalized
    .split(/(?<=[.?!。])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return raw;
}

export interface WordToken {
  raw: string;
  clean: string;
  isKorean: boolean;
}

export function tokenizeKoreanText(text: string): WordToken[] {
  // Preserve spaces and punctuation while separating Korean words
  const parts = text.split(/(\s+)/);
  return parts.map((raw) => {
    const clean = raw.replace(/^[^가-힣0-9a-zA-Z]+|[^가-힣0-9a-zA-Z]+$/g, '');
    const isKorean = /[가-힣]/.test(clean);
    return { raw, clean, isKorean };
  });
}

// Common Korean particles & endings to peel off when matching inflected words in the Reader
const NOUN_PARTICLES = [
  '에서부터',
  '으로부터',
  '에게는',
  '한테는',
  '에서는',
  '에서도',
  '으로는',
  '까지는',
  '부터는',
  '이라면',
  '이라고',
  '입니다',
  '이에요',
  '예요',
  '에서',
  '으로',
  '에게',
  '한테',
  '부터',
  '까지',
  '처럼',
  '보다',
  '하고',
  '이나',
  '라도',
  '이랑',
  '마다',
  '밖에',
  '조차',
  '만큼',
  '들은',
  '들을',
  '들이',
  '들의',
  '들에',
  '은',
  '는',
  '이',
  '가',
  '을',
  '를',
  '에',
  '의',
  '와',
  '과',
  '도',
  '만',
  '로',
  '께',
  '랑',
  '들',
];

const VERB_ENDINGS = [
  '겠습니다',
  '았습니다',
  '었습니다',
  '했습니다',
  '습니다',
  'ㅂ니다',
  '았어요',
  '었어요',
  '했어요',
  '겠어요',
  '으세요',
  '하세요',
  '세요',
  '아요',
  '어요',
  '해요',
  '여요',
  '았어',
  '었어',
  '했어',
  '아서',
  '어서',
  '해서',
  '으면',
  '지만',
  '는데',
  '은데',
  '니까',
  '려고',
  '고는',
  '네요',
  '군요',
  '면서',
  '도록',
  '기만',
  '하게',
  '하고',
  '하면',
  '하는',
  '해서',
  '하지',
  '하다',
  '고',
  '면',
  '서',
  '는',
  '은',
  '을',
  '기',
  '지',
  '게',
  '아',
  '어',
];

export interface LookupResult {
  surface: string;
  matchedVocab?: VocabItem;
  matchedGlossary?: ReadingGlossaryEntry;
}

const IRREGULAR_STEM_MAP: [prefix: string, lemma: string][] = [
  ['들어', '듣다'],
  ['들었', '듣다'],
  ['들을', '듣다'],
  ['들으', '듣다'],
  ['걸어', '걷다'],
  ['걸었', '걷다'],
  ['걸으', '걷다'],
  ['물어', '묻다'],
  ['물었', '묻다'],
  ['추워', '춥다'],
  ['추웠', '춥다'],
  ['추운', '춥다'],
  ['추우', '춥다'],
  ['더워', '덥다'],
  ['더웠', '덥다'],
  ['더운', '덥다'],
  ['어려워', '어렵다'],
  ['어려웠', '어렵다'],
  ['어려운', '어렵다'],
  ['쉬워', '쉽다'],
  ['쉬운', '쉽다'],
  ['매워', '맵다'],
  ['매운', '맵다'],
  ['가까워', '가깝다'],
  ['가까운', '가깝다'],
  ['아름다워', '아름답다'],
  ['아름다운', '아름답다'],
  ['도와', '돕다'],
  ['도왔', '돕다'],
  ['도울', '돕다'],
  ['몰라', '모르다'],
  ['몰랐', '모르다'],
  ['빨라', '빠르다'],
  ['빨랐', '빠르다'],
  ['달라', '다르다'],
  ['달랐', '다르다'],
  ['골라', '고르다'],
  ['골랐', '고르다'],
  ['불러', '부르다'],
  ['불렀', '부르다'],
  ['길러', '기르다'],
  ['바빠', '바쁘다'],
  ['바빴', '바쁘다'],
  ['아파', '아프다'],
  ['아팠', '아프다'],
  ['예뻐', '예쁘다'],
  ['슬퍼', '슬프다'],
  ['기뻐', '기쁘다'],
  ['나아', '낫다'],
  ['나았', '낫다'],
  ['지어', '짓다'],
  ['지었', '짓다'],
  ['부어', '붓다'],
  ['부었', '붓다'],
  ['그래', '그렇다'],
  ['어때', '어떻다'],
  ['됐', '되다'],
  ['돼', '되다'],
  ['왔', '오다'],
  ['봤', '보다'],
  ['갔', '가다'],
  ['썼', '쓰다'],
  ['써', '쓰다'],
  ['컸', '크다'],
  ['켜', '켜다'],
  ['꺼', '끄다'],
  ['열려', '열리다'],
  ['보여', '보이다'],
  ['들려', '들리다'],
  ['느껴', '느끼다'],
  ['바꿔', '바꾸다'],
  ['바뀌', '바뀌다'],
  ['사귀', '사귀다'],
  ['마셔', '마시다'],
  ['마셨', '마시다'],
  ['기다려', '기다리다'],
  ['기다렸', '기다리다'],
  ['이루어', '이루다'],
  ['이뤄', '이루다'],
  ['미쳐', '미치다'],
  ['가져가', '가져가다'],
  ['가져갔', '가져가다'],
  ['가져와', '가져오다'],
  ['가져왔', '가져오다'],
  ['데려가', '데려가다'],
  ['데려갔', '데려가다'],
  ['데려와', '데려오다'],
  ['데려왔', '데려오다'],
  ['보여줘', '보여주다'],
  ['보여줬', '보여주다'],
  ['들려줘', '들려주다'],
  ['들려줬', '들려주다'],
  ['가져', '가지다'],
  ['가졌', '가지다'],
];

/**
 * Algorithmic reverse-lemmatizer for productive Korean irregulars (ㅂ-불규칙, 르-불규칙)
 * so click-to-lookup in Reading resolves ANY inflected irregular in our 2,000+ word bank.
 */
function matchProductiveIrregular(clean: string, vocabByKr: Map<string, VocabItem>): VocabItem | undefined {
  // 1) ㅂ-irregular: ...워 / ...웠 / ...운 / ...우 → replace previous vowel syllable's empty coda with ㅂ (+17) + 다
  const bMatch = clean.match(/^([가-힣]+?)(워|웠|운|우)/);
  if (bMatch) {
    const base = bMatch[1];
    const lastCode = base.charCodeAt(base.length - 1);
    if (lastCode >= 0xac00 && lastCode <= 0xd7a3 && (lastCode - 0xac00) % 28 === 0) {
      const withB = base.slice(0, -1) + String.fromCharCode(lastCode + 17) + '다';
      if (vocabByKr.has(withB)) return vocabByKr.get(withB);
    }
  }
  // 2) 르-irregular: ...ㄹ-coda + (라|랐|러|렀) → strip ㄹ coda (-8) + 르다
  const rMatch = clean.match(/^([가-힣]+?)(라|랐|러|렀)/);
  if (rMatch) {
    const base = rMatch[1];
    const lastCode = base.charCodeAt(base.length - 1);
    if (lastCode >= 0xac00 && lastCode <= 0xd7a3 && (lastCode - 0xac00) % 28 === 8) {
      const withReu = base.slice(0, -1) + String.fromCharCode(lastCode - 8) + '르다';
      if (vocabByKr.has(withReu)) return vocabByKr.get(withReu);
    }
  }
  return undefined;
}

export function lookupKoreanWord(
  surface: string,
  allVocab: VocabItem[],
  glossary: ReadingGlossaryEntry[] = []
): LookupResult {
  const clean = surface.replace(/[^가-힣]/g, '');
  if (!clean) return { surface };

  // 1. Direct glossary match (exact or lemma)
  const exactGloss = glossary.find((g) => g.surface === clean || g.lemma === clean);
  if (exactGloss) {
    const linkedVocab = allVocab.find((v) => v.korean === exactGloss.lemma);
    return { surface: clean, matchedGlossary: exactGloss, matchedVocab: linkedVocab };
  }

  const vocabByKr = new Map<string, VocabItem>();
  for (const v of allVocab) {
    if (!vocabByKr.has(v.korean)) vocabByKr.set(v.korean, v);
  }

  // 2. Exact match in vocabulary
  if (vocabByKr.has(clean)) {
    return { surface: clean, matchedVocab: vocabByKr.get(clean) };
  }

  // 2b. Irregular conjugated forms lookup (e.g. 들었어요 -> 듣다, 추워서 -> 춥다, 몰랐어요 -> 모르다)
  for (const [pref, lemma] of IRREGULAR_STEM_MAP) {
    if (clean.startsWith(pref) && vocabByKr.has(lemma)) {
      return { surface: clean, matchedVocab: vocabByKr.get(lemma) };
    }
  }

  // 2c. Algorithmic reverse-lemmatizer for productive ㅂ- and 르-irregulars
  const productive = matchProductiveIrregular(clean, vocabByKr);
  if (productive) {
    return { surface: clean, matchedVocab: productive };
  }

  // 3. Strip noun particles
  for (const p of NOUN_PARTICLES) {
    if (clean.length > p.length && clean.endsWith(p)) {
      const stem = clean.slice(0, -p.length);
      if (vocabByKr.has(stem)) {
        return { surface: clean, matchedVocab: vocabByKr.get(stem) };
      }
      if (vocabByKr.has(`${stem}하다`)) {
        return { surface: clean, matchedVocab: vocabByKr.get(`${stem}하다`) };
      }
      if (vocabByKr.has(`${stem}적`)) {
        return { surface: clean, matchedVocab: vocabByKr.get(`${stem}적`) };
      }
    }
  }

  // 4. Strip verb/adjective endings and test stem + 다 / 하다
  for (const end of VERB_ENDINGS) {
    if (clean.length > end.length && clean.endsWith(end)) {
      const stem = clean.slice(0, -end.length);
      const candidates = [`${stem}다`, `${stem}하다`, stem];
      if (end.startsWith('해') || end.startsWith('했') || end.startsWith('하')) {
        candidates.unshift(`${stem}하다`);
      }
      if (end.startsWith('돼') || end.startsWith('됐') || end.startsWith('되')) {
        candidates.unshift(`${stem}되다`, `${stem}하다`, stem);
      }
      for (const c of candidates) {
        if (vocabByKr.has(c)) {
          return { surface: clean, matchedVocab: vocabByKr.get(c) };
        }
      }
    }
  }

  // 5. Longest prefix match (>= 2 syllables) for compounds/stems
  for (let len = Math.min(clean.length, 5); len >= 2; len--) {
    const prefix = clean.slice(0, len);
    if (vocabByKr.has(prefix)) {
      return { surface: clean, matchedVocab: vocabByKr.get(prefix) };
    }
    if (vocabByKr.has(`${prefix}다`)) {
      return { surface: clean, matchedVocab: vocabByKr.get(`${prefix}다`) };
    }
    if (vocabByKr.has(`${prefix}하다`)) {
      return { surface: clean, matchedVocab: vocabByKr.get(`${prefix}하다`) };
    }
  }
  // Single-syllable verb stems (가다, 오다, 보다, 먹다, 자다, 살다)
  if (clean.length >= 2) {
    const firstDa = `${clean[0]}다`;
    if (vocabByKr.has(firstDa)) {
      return { surface: clean, matchedVocab: vocabByKr.get(firstDa) };
    }
  }

  return { surface: clean };
}

/**
 * Generate a cloze sentence for any vocabulary item seamlessly
 */
export function buildClozeForWord(word: VocabItem): {
  sentence: string;
  answer: string;
  translation: string;
} {
  if (word.cloze) return word.cloze;
  const ex = word.examples[0];
  if (ex) {
    // Try exact Korean word replacement first
    if (ex.kr.includes(word.korean)) {
      return {
        sentence: ex.kr.replace(word.korean, '___'),
        answer: word.korean,
        translation: ex.ru,
      };
    }
    // For verbs/adjectives ending in 다, blank out stem
    if (word.korean.endsWith('다') && word.korean.length >= 2) {
      const stem = word.korean.slice(0, -1);
      if (stem.length >= 2 && ex.kr.includes(stem)) {
        return {
          sentence: ex.kr.replace(stem, '___'),
          answer: word.korean,
          translation: ex.ru,
        };
      }
      // If 하다 verb, check 해/했/하 forms
      if (word.korean.endsWith('하다') && word.korean.length >= 3) {
        const nounPart = word.korean.slice(0, -2);
        if (ex.kr.includes(nounPart)) {
          return {
            sentence: ex.kr.replace(nounPart, '___'),
            answer: word.korean,
            translation: ex.ru,
          };
        }
      }
    }
    return {
      sentence: `${ex.kr.replace(/\S+/, '___')} (${word.russian})`,
      answer: word.korean,
      translation: ex.ru,
    };
  }
  return {
    sentence: `___ (${word.russian})`,
    answer: word.korean,
    translation: word.russian,
  };
}

/**
 * Parse CSV/TSV or JSON bulk import into VocabItem[]
 * Expected CSV columns: korean, russian, example (optional), tag/topic (optional), level (optional)
 */
export function parseBulkVocabImport(rawInput: string): {
  items: VocabItem[];
  errors: string[];
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return { items: [], errors: ['Поле пустое. Вставьте CSV или JSON.'] };

  const items: VocabItem[] = [];
  const errors: string[] = [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      list.forEach((row, idx) => {
        const kr = String(row.korean ?? row.word ?? row.kr ?? '').trim();
        const ru = String(row.russian ?? row.translation ?? row.ru ?? '').trim();
        if (!kr || !ru) {
          errors.push(`Запись #${idx + 1}: требуется слово (korean/word) и перевод (russian/translation).`);
          return;
        }
        const exKr = String(row.example ?? row.exampleKr ?? '').trim();
        const exRu = String(row.exampleRu ?? '').trim();
        const tag = String(row.tag ?? row.topic ?? 'Личный словарь').trim();
        const lvlNum = Number(row.level ?? 1);
        const level: TopikLevel = ([1, 2, 3, 4, 5].includes(lvlNum) ? lvlNum : 1) as TopikLevel;
        const pos = (row.pos as PartOfSpeech) || 'сущ.';

        items.push({
          id: `custom-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          korean: kr,
          pronunciation: row.pronunciation ? String(row.pronunciation).trim() : undefined,
          russian: ru,
          pos,
          level,
          topic: tag || 'Личный словарь',
          collocations: Array.isArray(row.collocations) ? row.collocations : [],
          examples: exKr ? [{ kr: exKr, ru: exRu || ru, style: '해요체' }] : [],
          isCustom: true,
          createdAt: Date.now(),
        });
      });
      return { items, errors };
    } catch (e) {
      return {
        items: [],
        errors: [`Ошибка JSON: ${e instanceof Error ? e.message : 'неверный синтаксис'}`],
      };
    }
  }

  // CSV / TSV / semicolon parser
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  lines.forEach((line, idx) => {
    // Skip obvious header row
    if (idx === 0 && /^(слово|korean|word)/i.test(line.trim())) return;

    const delimiter = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    const cols = splitCsvLine(line, delimiter);
    const kr = (cols[0] ?? '').trim();
    const ru = (cols[1] ?? '').trim();
    const example = (cols[2] ?? '').trim();
    const tag = (cols[3] ?? 'Личный словарь').trim();
    const pron = (cols[4] ?? '').trim();

    if (!kr || !ru) {
      errors.push(`Строка ${idx + 1}: нужно минимум 2 столбца — «слово, перевод».`);
      return;
    }

    items.push({
      id: `custom-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      korean: kr,
      pronunciation: pron || undefined,
      russian: ru,
      pos: kr.endsWith('다') ? 'глаг.' : 'сущ.',
      level: 1,
      topic: tag || 'Личный словарь',
      collocations: [],
      examples: example ? [{ kr: example, ru: ru, style: '해요체' }] : [],
      isCustom: true,
      createdAt: Date.now(),
    });
  });

  return { items, errors };
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}
