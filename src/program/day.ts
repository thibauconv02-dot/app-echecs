import { DAY_START_HOUR } from '../config/evening'

/**
 * Session days are written "YYYY-MM-DD" (local time) and run from 4 am to 4 am:
 * a session at 00:30 belongs to the day before.
 */
function format(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function parse(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function sessionDay(ms: number): string {
  const d = new Date(ms)
  const previous = d.getHours() < DAY_START_HOUR
  return format(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (previous ? 1 : 0)))
}

/** Local midnight of a session day (ms), the "today" used for spaced repetition during a session. */
export function dayStart(day: string): number {
  return parse(day).getTime()
}

/** Monday of the week of a session day. */
export function weekStart(day: string): string {
  const d = parse(day)
  return format(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)))
}
