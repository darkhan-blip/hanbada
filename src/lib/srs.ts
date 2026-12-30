import type { SrsCardProgress, SrsRating, VocabItem } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function createInitialSrsCard(wordId: string, now = Date.now()): SrsCardProgress {
  return {
    wordId,
    status: 'new',
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    lapses: 0,
    dueDate: now,
    totalReviews: 0,
    correctReviews: 0,
  };
}

/**
 * SM-2 interval repetition with practical learning steps:
 * - Rating 1 (Снова): reset repetitions, lapse + 1, re-show in 10 minutes
 * - Rating 2 (Трудно): modest interval growth, EF - 0.15
 * - Rating 3 (Хорошо): standard SM-2 progression (1d -> 6d -> interval * EF)
 * - Rating 4 (Легко): boosted interval + EF + 0.15
 */
export function reviewSrsCard(
  existing: SrsCardProgress | undefined,
  wordId: string,
  rating: SrsRating,
  now = Date.now()
): SrsCardProgress {
  const card = existing ? { ...existing } : createInitialSrsCard(wordId, now);
  card.totalReviews += 1;
  card.lastReviewedAt = now;

  const isFirstReview = card.repetitions === 0;

  if (rating === 1) {
    // Again
    card.repetitions = 0;
    card.lapses += 1;
    card.easeFactor = Math.max(1.3, Number((card.easeFactor - 0.2).toFixed(2)));
    card.interval = 10 / (24 * 60); // 10 minutes in days
    card.status = 'learning';
    card.dueDate = now + 10 * MINUTE_MS;
    return card;
  }

  card.correctReviews += 1;

  if (rating === 2) {
    // Hard
    card.easeFactor = Math.max(1.3, Number((card.easeFactor - 0.15).toFixed(2)));
    if (isFirstReview) {
      card.interval = 0.5; // 12 hours
      card.repetitions = 1;
      card.status = 'learning';
      card.dueDate = now + 12 * 60 * MINUTE_MS;
    } else if (card.repetitions === 1) {
      card.interval = 2;
      card.repetitions = 2;
      card.status = 'review';
      card.dueDate = now + 2 * DAY_MS;
    } else {
      card.interval = Math.max(1, Math.round(card.interval * 1.2));
      card.repetitions += 1;
      card.status = card.interval >= 21 ? 'mastered' : 'review';
      card.dueDate = now + card.interval * DAY_MS;
    }
    return card;
  }

  if (rating === 3) {
    // Good
    if (isFirstReview) {
      card.interval = 1;
      card.repetitions = 1;
      card.status = 'learning';
    } else if (card.repetitions === 1) {
      card.interval = 6;
      card.repetitions = 2;
      card.status = 'review';
    } else {
      card.interval = Math.max(1, Math.round(card.interval * card.easeFactor));
      card.repetitions += 1;
      card.status = card.interval >= 21 ? 'mastered' : 'review';
    }
    card.dueDate = now + card.interval * DAY_MS;
    return card;
  }

  // Rating 4: Easy
  card.easeFactor = Math.min(3.2, Number((card.easeFactor + 0.15).toFixed(2)));
  if (isFirstReview) {
    card.interval = 4;
    card.repetitions = 2;
    card.status = 'review';
  } else if (card.repetitions === 1) {
    card.interval = 9;
    card.repetitions = 2;
    card.status = 'review';
  } else {
    card.interval = Math.max(2, Math.round(card.interval * card.easeFactor * 1.3));
    card.repetitions += 1;
    card.status = card.interval >= 21 ? 'mastered' : 'review';
  }
  card.dueDate = now + card.interval * DAY_MS;
  return card;
}

export function formatIntervalRu(intervalDays: number): string {
  if (intervalDays < 1 / 24) {
    const mins = Math.max(1, Math.round(intervalDays * 24 * 60));
    return `${mins} мин`;
  }
  if (intervalDays < 1) {
    const hrs = Math.max(1, Math.round(intervalDays * 24));
    return `${hrs} ч`;
  }
  if (intervalDays < 30) {
    const days = Math.round(intervalDays);
    return `${days} дн.`;
  }
  const months = Number((intervalDays / 30).toFixed(1));
  return `${months} мес.`;
}

export function previewRatingIntervals(
  existing: SrsCardProgress | undefined,
  wordId: string,
  now = Date.now()
): Record<SrsRating, string> {
  return {
    1: formatIntervalRu(reviewSrsCard(existing, wordId, 1, now).interval),
    2: formatIntervalRu(reviewSrsCard(existing, wordId, 2, now).interval),
    3: formatIntervalRu(reviewSrsCard(existing, wordId, 3, now).interval),
    4: formatIntervalRu(reviewSrsCard(existing, wordId, 4, now).interval),
  };
}

export function isCardDue(card: SrsCardProgress | undefined, now = Date.now()): boolean {
  if (!card || card.status === 'new') return false;
  return card.dueDate <= now;
}

export function isCardLeech(card: SrsCardProgress | undefined, threshold = 3): boolean {
  if (!card) return false;
  return card.lapses >= threshold;
}

export interface QueueCounts {
  newCount: number;
  dueCount: number;
  masteredCount: number;
  learningCount: number;
  leechCount: number;
}

export function getQueueCounts(
  words: VocabItem[],
  srsMap: Record<string, SrsCardProgress>,
  leechThreshold = 3,
  now = Date.now()
): QueueCounts {
  let newCount = 0;
  let dueCount = 0;
  let masteredCount = 0;
  let learningCount = 0;
  let leechCount = 0;

  for (const w of words) {
    const p = srsMap[w.id];
    if (!p || p.status === 'new') {
      newCount++;
    } else {
      if (p.dueDate <= now) dueCount++;
      if (p.status === 'mastered') masteredCount++;
      if (p.status === 'learning') learningCount++;
      if (p.lapses >= leechThreshold) leechCount++;
    }
  }

  return { newCount, dueCount, masteredCount, learningCount, leechCount };
}

export type QueueFilter = 'smart' | 'new' | 'due' | 'leeches' | 'custom' | 'all';

export function buildStudyQueue(
  words: VocabItem[],
  srsMap: Record<string, SrsCardProgress>,
  filter: QueueFilter,
  limit = 20,
  leechThreshold = 3,
  now = Date.now()
): VocabItem[] {
  const due: VocabItem[] = [];
  const fresh: VocabItem[] = [];
  const leeches: VocabItem[] = [];
  const rest: VocabItem[] = [];

  for (const w of words) {
    const p = srsMap[w.id];
    if (p && p.lapses >= leechThreshold) {
      leeches.push(w);
    }
    if (!p || p.status === 'new') {
      fresh.push(w);
    } else if (p.dueDate <= now) {
      due.push(w);
    } else {
      rest.push(w);
    }
  }

  // Sort due cards oldest-due first
  due.sort((a, b) => (srsMap[a.id]?.dueDate ?? 0) - (srsMap[b.id]?.dueDate ?? 0));
  leeches.sort((a, b) => (srsMap[b.id]?.lapses ?? 0) - (srsMap[a.id]?.lapses ?? 0));

  switch (filter) {
    case 'new':
      return fresh.slice(0, limit);
    case 'due':
      return due.slice(0, limit);
    case 'leeches':
      return leeches.slice(0, limit);
    case 'custom':
      return words.filter((w) => w.isCustom).slice(0, limit);
    case 'all':
      return [...due, ...fresh, ...rest].slice(0, limit);
    case 'smart':
    default: {
      const combined = [...due, ...fresh];
      if (combined.length === 0) return rest.slice(0, limit);
      return combined.slice(0, limit);
    }
  }
}
