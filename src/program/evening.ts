import { LONDON_FROM_EVENING } from '../config/evening'
import { isDue, schedule, type LineReview } from '../trainer/schedule'
import { weekStart } from './day'

/** A finished evening (one per session day). */
export interface EveningRecord {
  day: string // session day, "YYYY-MM-DD"
  completedAt: number
  /** The London System was ticked that evening. */
  london: boolean
}

/** Evenings done in the week (Monday to Sunday) of `day`. */
export function eveningsOfWeek(evenings: EveningRecord[], day: string): EveningRecord[] {
  return evenings.filter((e) => weekStart(e.day) === weekStart(day))
}

/** Block 2 is London from the 3rd evening of the week on, as long as it was not ticked that week. */
export function isLondonEvening(evenings: EveningRecord[], day: string): boolean {
  const week = eveningsOfWeek(evenings, day)
  const rank = week.filter((e) => e.day !== day).length + 1
  return rank >= LONDON_FROM_EVENING && !week.some((e) => e.london)
}

/**
 * Next puzzle of the evening: due (oldest first), then never seen, then already seen (least recent first).
 * The last group is extra practice: it does not change the calendar. A puzzle is shown once per evening.
 */
export function nextPuzzle<T extends { id: string }>(
  puzzles: T[],
  reviews: Map<string, LineReview>,
  shown: Set<string>,
  today: number,
): { puzzle: T; scheduled: boolean } | null {
  const left = puzzles.filter((p) => !shown.has(p.id))
  const by = (key: 'due' | 'lastReviewed') => (a: T, b: T) => reviews.get(a.id)![key] - reviews.get(b.id)![key]
  const due = left.filter((p) => isDue(reviews.get(p.id), today)).sort(by('due'))[0]
  const scheduled = due ?? left.find((p) => !reviews.has(p.id))
  if (scheduled) return { puzzle: scheduled, scheduled: true }
  const seen = left.sort(by('lastReviewed'))[0]
  return seen ? { puzzle: seen, scheduled: false } : null
}

/** The last recorded attempt was a failure (a success after it moves the line to box 2). */
export function isMissed(review: LineReview | undefined): boolean {
  return review !== undefined && review.box === 1 && review.lapses > 0
}

/** Next line to recite: least played tonight, then missed lines, then the least seen ones, then file order. */
export function nextLine<T extends { id: string }>(lines: T[], reviews: Map<string, LineReview>, playsTonight: Map<string, number>): T | null {
  const rank = (l: T) => {
    const r = reviews.get(l.id)
    return [playsTonight.get(l.id) ?? 0, isMissed(r) ? 0 : 1, r?.reviews ?? 0]
  }
  return (
    [...lines].sort((a, b) => {
      const ra = rank(a)
      const rb = rank(b)
      return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2]
    })[0] ?? null
  )
}

/**
 * Review of a line recited in the evening. Reciting it before it is due must not push it further away
 * in the opening trainer: an early success only counts as one more view. A failure always resets it.
 */
export function reviewLine(prev: LineReview | undefined, lineId: string, success: boolean, today: number, now: number): LineReview {
  if (prev && success && !isDue(prev, today)) return { ...prev, reviews: prev.reviews + 1, lastReviewed: now }
  return { ...schedule(prev, lineId, success, today), lastReviewed: now }
}
