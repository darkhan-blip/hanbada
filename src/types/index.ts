export type TopikLevel = 1 | 2 | 3 | 4 | 5;

export type VocabTopic =
  | 'Базовые глаголы речи'
  | 'Разговорные глаголы и действия'
  | 'Базовые прилагательные'
  | 'Числа, время и разговорные фразы'
  | 'Живая речь, наречия и звукоподражания'
  | 'Дом, одежда и вещи'
  | 'Люди, семья и цифровой быт'
  | 'Общение, быт, учёба и медиа'
  | 'Природа, погода и животные'
  | 'Корейская еда, город и быт'
  | 'Покупки, кафе, кухня и сервис'
  | 'Спорт, поездки и самочувствие'
  | 'Повседневность и быт'
  | 'Еда и кухня'
  | 'Путешествия и транспорт'
  | 'Работа и учёба'
  | 'Отношения и эмоции'
  | 'Здоровье и тело'
  | 'Город и покупки'
  | 'Общество и культура'
  | 'Наречия и связки TOPIK II'
  | 'Мышление, наука и карьера'
  | 'Идиомы и выражения'
  | 'Экономика, право и технологии';

export type SpeechStyle = '해요체' | '반말' | '하십시오체' | '해라체';

export type PartOfSpeech =
  | 'сущ.'
  | 'глаг.'
  | 'прил.'
  | 'нареч.'
  | 'мест.'
  | 'числ.'
  | 'выраж.'
  | 'идиома'
  | 'союз'
  | 'частица';

export interface HanjaRoot {
  root: string; // e.g. '학 (學)'
  meaning: string; // e.g. 'учёба, знание'
  related: string[]; // e.g. ['학생', '학교', '학원']
}

export interface Collocation {
  kr: string;
  ru: string;
}

export interface VocabExample {
  kr: string;
  ru: string;
  style: SpeechStyle;
}

export interface VocabItem {
  id: string;
  korean: string;
  pronunciation?: string; // e.g. '[한구거]' when phonological change occurs
  russian: string;
  pos: PartOfSpeech;
  level: TopikLevel;
  topic: VocabTopic | string;
  hanjaRoot?: HanjaRoot;
  collocations: Collocation[];
  examples: VocabExample[];
  cloze?: {
    sentence: string; // with ___ placeholder
    answer: string;
    translation: string;
  };
  note?: string; // Nuance warning, synonym distinction, or grammatical restriction
  isCustom?: boolean;
  createdAt?: number;
}

// SM-2 SRS State per vocabulary item
export type SrsCardStatus = 'new' | 'learning' | 'review' | 'mastered';

export interface SrsCardProgress {
  wordId: string;
  status: SrsCardStatus;
  easeFactor: number; // default 2.5, min 1.3
  interval: number; // days (can be fractional for intraday learning steps)
  repetitions: number;
  lapses: number; // times rated Again — drives Leech detection
  dueDate: number; // epoch ms
  lastReviewedAt?: number;
  totalReviews: number;
  correctReviews: number;
}

export type SrsRating = 1 | 2 | 3 | 4; // 1=Снова, 2=Трудно, 3=Хорошо, 4=Легко

export type VocabTrainingMode = 'kr-ru' | 'ru-kr' | 'audio' | 'cloze' | 'mixed';

// Grammar Module
export type GrammarCategory =
  | 'Время и порядок'
  | 'Причина и следствие'
  | 'Условие и предположение'
  | 'Цель и намерение'
  | 'Вежливость и просьбы'
  | 'Косвенная речь'
  | 'Связки и контраст'
  | 'Способность и опыт'
  | 'Степень, неизбежность и залог';

export interface GrammarComparison {
  vsPattern: string;
  explanation: string;
  exampleA: { kr: string; ru: string };
  exampleB: { kr: string; ru: string };
}

export interface GrammarStyleExample {
  formal: string; // 하십시오체 / письменный -다
  polite: string; // 해요체
  casual: string; // 반말
  ru: string;
}

export interface SentenceBuilderTask {
  id: string;
  grammarId: string;
  ruPrompt: string;
  tokens: string[]; // ordered correct tokens
  hint?: string;
}

export interface TranslationDrillTask {
  id: string;
  grammarId: string;
  ruPrompt: string;
  acceptedAnswers: string[];
  literalHint?: string;
}

export interface GrammarItem {
  id: string;
  pattern: string;
  titleRu: string;
  level: TopikLevel;
  category: GrammarCategory;
  summary: string;
  formation: {
    withBatchim: string;
    withoutBatchim: string;
    rieulRule?: string;
    irregularNotes: string[];
  };
  comparisons: GrammarComparison[];
  examples: GrammarStyleExample[];
  builderTasks: SentenceBuilderTask[];
  translationTasks: TranslationDrillTask[];
}

export type IrregularType =
  | 'regular'
  | 'ㅂ'
  | 'ㄷ'
  | '르'
  | 'ㅎ'
  | 'ㅅ'
  | 'ㅡ'
  | 'ㄹ'
  | 'залог'
  | 'косв.';

export interface ConjugationTask {
  id: string;
  lemma: string;
  meaningRu: string;
  targetPattern: string;
  expected: string;
  acceptedVariants?: string[];
  irregularType: IrregularType;
  level: TopikLevel;
  explanation: string;
}

export interface ConfusableGrammarTask {
  id: string;
  level: TopikLevel;
  sentenceWithBlank: string; // Korean sentence with ( ___ )
  translationRu: string;
  options: string[]; // 4 Korean forms
  correctIndex: number;
  explanationRu: string; // Explains WHY correct fits and why distractors fail!
  relatedGrammarIds?: string[];
}

// Listening & Phonetics Module
export interface DialogueLine {
  speaker: string;
  kr: string;
  pronunciation?: string;
  ru: string;
}

export interface ListeningExercise {
  id: string;
  title: string;
  level: TopikLevel;
  type: 'dictation' | 'dialogue';
  topic: string;
  textKr?: string; // for single-sentence dictation
  pronunciation?: string;
  translationRu?: string;
  lines?: DialogueLine[]; // for multi-line dialogues
  focusNote: string;
}

export type PhoneticCategory =
  | 'Связывание'
  | 'Назализация'
  | 'Плавная ассимиляция'
  | 'Придыхание и ㅎ'
  | 'Усиление и сайсиот'
  | 'Двойной 받침 и вставка ㄴ'
  | 'Палатализация и 의';

export interface PhoneticCard {
  id: string;
  ruleName: string;
  ruleKr: string;
  category: PhoneticCategory;
  written: string;
  pronounced: string; // e.g. '한구거'
  meaningRu: string;
  explanation: string;
  trapWarning?: string; // Subtle trap where learners often misapply the rule
  distractors: string[]; // wrong options for quiz
  moreExamples: string[];
}

// Writing Module
export interface WritingChecklistItem {
  id: string;
  label: string;
  type: 'word' | 'grammar';
  matchers: string[]; // substrings or stems that satisfy checklist item
}

export interface WritingChartRow {
  label: string;
  valueA: string;
  valueB?: string;
}

export interface WritingTask {
  id: string;
  title: string;
  format:
    | 'Заметка / сообщение'
    | 'Письмо'
    | 'TOPIK II №51–52'
    | 'TOPIK II №53 (График)'
    | 'Мини-эссе TOPIK II'
    | 'TOPIK II №54 (Эссе)';
  level: TopikLevel;
  promptRu: string;
  minChars: number;
  maxChars: number;
  recommendedMinutes: number;
  chartData?: {
    title: string;
    subtitle: string;
    colA: string;
    colB?: string;
    rows: WritingChartRow[];
    causes: string[];
  };
  checklist: WritingChecklistItem[];
  tips: string[];
  modelAnswerKr: string;
  modelAnswerRu: string;
}

export interface WritingPhraseGroup {
  category: string;
  phrases: { kr: string; ru: string; usageNote: string }[];
}

// Reading Module
export interface ReadingQuestion {
  questionRu: string;
  options: string[];
  correctIndex: number;
  explanationRu: string;
}

export interface ReadingGlossaryEntry {
  surface: string;
  lemma: string;
  pronunciation?: string;
  russian: string;
  pos: PartOfSpeech;
  level: TopikLevel;
}

export interface ReadingText {
  id: string;
  titleKr: string;
  titleRu: string;
  level: TopikLevel;
  genre: string;
  paragraphsKr: string[];
  paragraphsRu: string[];
  glossary: ReadingGlossaryEntry[];
  grammarIds?: string[]; // Cross-links to Grammar Catalog patterns present in this text
  questions: ReadingQuestion[];
}

// Activity & Persistence State
export interface DailyActivity {
  date: string; // YYYY-MM-DD
  newWords: number;
  reviews: number;
  grammarDrills: number;
  listeningDone: number;
  writingDone: number;
  readingDone: number;
  totalActions: number;
}

export interface DailyGoals {
  newWords: number;
  reviews: number;
  practiceTasks: number; // listening + writing + grammar drills
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppSettings {
  theme: ThemePreference;
  speechRate: number; // 0.7 | 0.85 | 1.0 | 1.15
  preferredVoiceURI: string;
  defaultVocabMode: VocabTrainingMode;
  dailyGoals: DailyGoals;
  leechThreshold: number; // default 3 lapses
  geminiApiKey: string;
  geminiModel: string; // default 'gemini-3.8-flash'
  showKeyboardHint: boolean;
}

export interface UserState {
  version: number;
  srs: Record<string, SrsCardProgress>;
  customVocab: VocabItem[];
  masteredGrammarIds: string[];
  completedConjugationIds: string[];
  completedNuanceIds?: string[];
  completedListeningIds: string[];
  completedPhoneticIds: string[];
  completedWritingIds: string[];
  writingDrafts: Record<string, string>;
  completedReadingIds: string[];
  activityByDate: Record<string, DailyActivity>;
  settings: AppSettings;
  updatedAt: number;
}

export type NavSection =
  | 'dashboard'
  | 'vocabulary'
  | 'grammar'
  | 'listening'
  | 'writing'
  | 'reading'
  | 'settings';
