import { Chess } from 'chess.js'
import seances from '../../data/seances.json'
import type { RepLine } from '../repertoire/parse'
import { positionKey } from '../services/analysis'

/** One week of data/seances.json. */
export interface ProgramWeek {
  semaine: number
  debut: string // Monday, "YYYY-MM-DD"
  titre: string
  fichier: string // e.g. "repertoire/noirs/caro-kann.pgn"
  couleur: 'blancs' | 'noirs'
  /** Line beginnings: English SAN, and the key (first 4 FEN fields) of the position reached. */
  entrees: { coups: string; cle: string }[]
  /** Written by the user only. */
  monIdee: string
}

export const programWeeks = seances as ProgramWeek[]

/** Keys of every position a line goes through. */
function lineKeys(line: RepLine): Set<string> {
  const chess = new Chess()
  const keys = new Set([positionKey(chess.fen())])
  for (const m of line.moves) {
    chess.move(m.san)
    keys.add(positionKey(chess.fen()))
  }
  return keys
}

/** Lines of a week: those going through one of its entries, whatever the move order. */
export function linesOfWeek(week: ProgramWeek, lines: RepLine[]): RepLine[] {
  const color = week.couleur === 'blancs' ? 'white' : 'black'
  return lines.filter((l) => {
    if (l.color !== color || `repertoire/${l.fileId}.pgn` !== week.fichier) return false
    const keys = lineKeys(l)
    return week.entrees.some((e) => keys.has(e.cle))
  })
}

/** Repertoire lines that belong to no week: reported to the user, never changed. */
export function orphanLines(weeks: ProgramWeek[], lines: RepLine[]): RepLine[] {
  const covered = new Set(weeks.flatMap((w) => linesOfWeek(w, lines).map((l) => l.id)))
  return lines.filter((l) => !covered.has(l.id))
}

/** Week of a session day: the first one before the program starts, the last one once it is over. */
export function weekOf(weeks: ProgramWeek[], day: string): ProgramWeek {
  return weeks.findLast((w) => w.debut <= day) ?? weeks[0]
}
