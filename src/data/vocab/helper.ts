import type { HanjaRoot, PartOfSpeech, SpeechStyle, TopikLevel, VocabItem, VocabTopic } from '../../types';

/**
 * Compact, type-safe tuple format for authoring scalable Korean vocabulary banks.
 * Optional 9th element (`note`) stores nuance warnings, synonym distinctions, or grammar restrictions.
 */
export type RawVocabTuple = [
  korean: string,
  pronunciation: string | null,
  russian: string,
  pos: PartOfSpeech,
  level: TopikLevel,
  hanja: [root: string, meaning: string, related: string[]] | null,
  collocations: [kr: string, ru: string][],
  examples: [kr: string, ru: string, style: SpeechStyle][],
  note?: string,
];

export function buildTopicVocab(topic: VocabTopic, prefix: string, entries: RawVocabTuple[]): VocabItem[] {
  return entries.map((entry, idx) => {
    const [korean, pronunciation, russian, pos, level, hanja, collocations, examples, note] = entry;
    const hanjaRoot: HanjaRoot | undefined = hanja
      ? { root: hanja[0], meaning: hanja[1], related: hanja[2] }
      : undefined;

    return {
      id: `${prefix}-${String(idx + 1).padStart(3, '0')}`,
      korean,
      pronunciation: pronunciation ?? undefined,
      russian,
      pos,
      level,
      topic,
      hanjaRoot,
      collocations: collocations.map(([kr, ru]) => ({ kr, ru })),
      examples: examples.map(([kr, ru, style]) => ({ kr, ru, style })),
      note: note ?? undefined,
    };
  });
}
