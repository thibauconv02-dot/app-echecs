import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { dayStart, sessionDay, weekStart } from '../src/program/day'
import { eveningsOfWeek, isLondonEvening, isMissed, nextLine, nextPuzzle, reviewLine, type EveningRecord } from '../src/program/evening'
import { linesOfWeek, orphanLines, programWeeks, weekOf } from '../src/program/weeks'
import { parseRepertoireFile } from '../src/repertoire/parse'
import { positionKey } from '../src/services/analysis'
import { schedule, type LineReview } from '../src/trainer/schedule'

const lines = ['blancs/trompowsky.pgn', 'noirs/caro-kann.pgn', 'noirs/caro-kann-fantaisie.pgn', 'noirs/ragozine.pgn'].flatMap((path) =>
  parseRepertoireFile({ path, content: readFileSync(join(__dirname, '..', 'repertoire', path), 'utf8') }),
)
const at = (y: number, m: number, d: number, h = 21, min = 0) => new Date(y, m - 1, d, h, min).getTime()
const evening = (day: string, london = false): EveningRecord => ({ day, london, completedAt: 0 })
const review = (lineId: string, o: Partial<LineReview> = {}): LineReview => ({ lineId, box: 2, due: 0, lastReviewed: 0, reviews: 1, lapses: 0, ...o })
const mapOf = (...rs: LineReview[]) => new Map(rs.map((r) => [r.lineId, r]))

describe('seances.json', () => {
  it('has keys matching its moves, from the start of the right file', () => {
    for (const w of programWeeks) {
      for (const e of w.entrees) {
        const c = new Chess()
        e.coups.split(' ').forEach((s) => c.move(s))
        expect(positionKey(c.fen())).toBe(e.cle)
      }
    }
  })
  it('covers the 40 repertoire lines, each in one week', () => {
    expect(lines).toHaveLength(40)
    expect(programWeeks.map((w) => linesOfWeek(w, lines).length)).toEqual([4, 3, 6, 5, 5, 6, 7, 4])
    expect(orphanLines(programWeeks, lines)).toEqual([])
  })
  it('finds lines by position, not by move order', () => {
    const [transposed] = parseRepertoireFile({ path: 'noirs/caro-kann.pgn', content: '1. d4 d5 2. e4 c6 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6 6. Nf3 Nd7 *' })
    expect(linesOfWeek(programWeeks[0], [transposed])).toHaveLength(1)
  })
  it('reports a line that belongs to no week', () => {
    const [extra] = parseRepertoireFile({ path: 'noirs/caro-kann.pgn', content: '1. e4 c6 2. c4 d5 *' })
    expect(orphanLines(programWeeks, [...lines, extra])).toEqual([extra])
  })
  it('gives the week of a day, before, during and after the program', () => {
    const n = (day: string) => weekOf(programWeeks, day).semaine
    expect(['2026-12-25', '2026-12-28', '2027-01-03', '2027-01-04', '2027-02-21', '2027-06-01'].map(n)).toEqual([1, 1, 1, 2, 8, 8])
  })
})

describe('session day (4 am to 4 am)', () => {
  it('counts a session at 00:30 for the day before', () => {
    expect(sessionDay(at(2026, 12, 30, 0, 30))).toBe('2026-12-29')
    expect(sessionDay(at(2027, 1, 1, 0, 30))).toBe('2026-12-31')
  })
  it('counts Sunday evening after midnight for the week that ends', () => {
    const day = sessionDay(at(2027, 1, 4, 0, 30)) // Monday 4 Jan, 00:30
    expect(day).toBe('2027-01-03')
    expect(weekStart(day)).toBe('2026-12-28')
    expect(weekOf(programWeeks, day).semaine).toBe(1)
    expect(eveningsOfWeek([evening('2026-12-28'), evening(day)], '2026-12-30')).toHaveLength(2)
    expect(eveningsOfWeek([evening(day)], '2027-01-04')).toHaveLength(0)
  })
  it('changes day at 4:00', () => {
    expect(sessionDay(at(2027, 1, 4, 3, 59))).toBe('2027-01-03')
    expect(sessionDay(at(2027, 1, 4, 4, 0))).toBe('2027-01-04')
  })
})

describe('London evening', () => {
  const two = [evening('2026-12-28'), evening('2026-12-29')]
  it('is the 3rd evening of the week', () => {
    expect(isLondonEvening([], '2026-12-28')).toBe(false)
    expect(isLondonEvening(two.slice(0, 1), '2026-12-29')).toBe(false)
    expect(isLondonEvening(two, '2026-12-31')).toBe(true)
    expect(isLondonEvening(two, '2027-01-04')).toBe(false)
  })
  it('is postponed until ticked, then over for the week', () => {
    expect(isLondonEvening([...two, evening('2026-12-31')], '2027-01-01')).toBe(true)
    expect(isLondonEvening([...two, evening('2026-12-31', true)], '2027-01-01')).toBe(false)
  })
  it('does not count tonight twice when the session is played again', () => {
    expect(isLondonEvening(two, '2026-12-29')).toBe(false)
  })
})

describe('evening choices', () => {
  const today = dayStart('2026-12-28')
  const ids = (...xs: string[]) => xs.map((id) => ({ id }))

  it('brings a missed puzzle back 3 days later', () => {
    expect(schedule(undefined, 'p', false, today, 3)).toMatchObject({ box: 1, lapses: 1, due: dayStart('2026-12-31') })
    expect(schedule(undefined, 'p', true, today, 3).due).toBe(dayStart('2026-12-29'))
  })
  it('picks due puzzles, then new ones, then seen ones off the calendar', () => {
    const reviews = mapOf(review('seen', { due: today + 1e9, lastReviewed: 5 }), review('older', { due: today + 1e9, lastReviewed: 1 }), review('due', { due: today }))
    const shown = new Set<string>()
    const order: [string, boolean][] = []
    for (let p; (p = nextPuzzle(ids('seen', 'older', 'new', 'due'), reviews, shown, today)); shown.add(p.puzzle.id)) order.push([p.puzzle.id, p.scheduled])
    expect(order).toEqual([['due', true], ['new', true], ['older', false], ['seen', false]])
  })
  it('picks missed lines, then the least seen, and all lines before a second round', () => {
    const reviews = mapOf(review('a', { reviews: 4 }), review('b', { reviews: 2 }), review('missed', { box: 1, reviews: 9, lapses: 1 }))
    const plays = new Map<string, number>()
    const order: string[] = []
    for (let i = 0; i < 5; i++) {
      const l = nextLine(ids('a', 'b', 'missed', 'new'), reviews, plays)!
      order.push(l.id)
      plays.set(l.id, (plays.get(l.id) ?? 0) + 1)
    }
    expect(order).toEqual(['missed', 'new', 'b', 'a', 'missed'])
  })
  it('does not push a line further away when it is recited before its date', () => {
    const early = review('l', { box: 3, due: today + 5 * 86400000, reviews: 3 })
    expect(reviewLine(early, 'l', true, today, 42)).toEqual({ ...early, reviews: 4, lastReviewed: 42 })
    const missed = reviewLine(early, 'l', false, today, 42)
    expect(missed).toMatchObject({ box: 1, due: dayStart('2026-12-29'), lapses: 1 })
    expect(isMissed(missed)).toBe(true)
    expect(reviewLine(review('l', { due: today }), 'l', true, today, 42).box).toBe(3)
  })
})
