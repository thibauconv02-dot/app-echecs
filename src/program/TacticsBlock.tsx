import { useEffect, useState } from 'react'
import { BLOCK_MINUTES, LAZY_PUZZLES, PUZZLE_LOCK_SECONDS, PUZZLE_RETRY_DAYS } from '../config/evening'
import { db } from '../db/db'
import { PuzzlePlayer } from '../puzzles/PuzzlePlayer'
import type { Puzzle } from '../puzzles/types'
import { schedule, type LineReview } from '../trainer/schedule'
import { dayStart } from './day'
import { nextPuzzle } from './evening'
import { formatCountdown, useCountdown } from './useCountdown'

interface Props {
  day: string
  /** Lazy evening: a fixed number of puzzles instead of 10 minutes. */
  lazy: boolean
  onDone: () => void
  onQuit: () => void
  onGoToPuzzles: () => void
}

interface Deck {
  puzzles: Puzzle[]
  reviews: Map<string, LineReview>
  shown: Set<string>
  current: { puzzle: Puzzle; scheduled: boolean } | null
}

/** Block 1 (exercise A): my puzzles, 10 s to think, one try. */
export function TacticsBlock({ day, lazy, onDone, onQuit, onGoToPuzzles }: Props) {
  const today = dayStart(day)
  const [endsAt] = useState(() => Date.now() + BLOCK_MINUTES * 60_000)
  const left = useCountdown(endsAt)
  const [deck, setDeck] = useState<Deck | null>(null)
  const [count, setCount] = useState(0) // puzzles finished tonight
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    let cancelled = false
    void Promise.all([db.puzzles.toArray(), db.puzzleReviews.toArray()]).then(([ps, rs]) => {
      if (cancelled) return
      const puzzles = ps.filter((p) => !p.disabled).sort((a, b) => b.endTime - a.endTime || a.ply - b.ply)
      const reviews = new Map(rs.map((r) => [r.lineId, r]))
      const shown = new Set<string>()
      setDeck({ puzzles, reviews, shown, current: nextPuzzle(puzzles, reviews, shown, today) })
    })
    return () => {
      cancelled = true
    }
  }, [today])

  if (!deck) return <p className="muted">Chargement…</p>

  if (!deck.current) {
    return (
      <div className="empty-state">
        <div className="empty-icon">♞</div>
        <h3>Pas encore de puzzles</h3>
        <p className="muted">Crée d’abord des puzzles à partir de tes parties, dans l’écran Puzzles.</p>
        <div className="create-row">
          <button className="primary" onClick={onGoToPuzzles}>Aller aux puzzles</button>
          {!lazy && <button onClick={onDone} data-testid="skip-tactics">Passer au bloc 2</button>}
          <button onClick={onQuit}>Retour</button>
        </div>
      </div>
    )
  }

  const { puzzle, scheduled } = deck.current
  const over = lazy ? count >= LAZY_PUZZLES : left === 0

  function goOn(base: Deck) {
    const shown = new Set(base.shown).add(puzzle.id)
    const current = nextPuzzle(base.puzzles, base.reviews, shown, today)
    if (!current) return onDone()
    setDeck({ ...base, shown, current })
    setFinished(false)
  }

  async function onFinish(success: boolean) {
    setCount((c) => c + 1)
    setFinished(true)
    if (!scheduled) return
    const review = { ...schedule(deck!.reviews.get(puzzle.id), puzzle.id, success, today, PUZZLE_RETRY_DAYS), lastReviewed: Date.now() }
    await db.puzzleReviews.put(review)
  }

  async function markWrong() {
    await db.puzzles.update(puzzle.id, { disabled: true })
    await db.puzzleReviews.delete(puzzle.id)
    // A puzzle dropped after being played does not count.
    if (finished) setCount((c) => c - 1)
    if (!lazy && left === 0) return onDone()
    goOn({ ...deck!, puzzles: deck!.puzzles.filter((p) => p.id !== puzzle.id) })
  }

  return (
    <div>
      <div className="toolbar">
        <strong>{lazy ? 'Soir de flemme' : 'Bloc 1 · Tactique'}</strong>
        <span className="muted" data-testid="block-progress">
          {lazy ? `Puzzle ${Math.min(count + (finished ? 0 : 1), LAZY_PUZZLES)} / ${LAZY_PUZZLES}` : left > 0 ? formatCountdown(left) : 'Temps écoulé : dernier puzzle'}
        </span>
        {finished && (
          <button className="primary" onClick={() => (over ? onDone() : goOn(deck))} data-testid="evening-next" autoFocus>
            {over ? (lazy ? 'Terminer' : 'Passer au bloc 2 →') : 'Puzzle suivant →'}
          </button>
        )}
        <button onClick={markWrong} title="Retire définitivement ce puzzle">Ce puzzle est faux</button>
        <button onClick={onQuit}>Arrêter la séance</button>
      </div>
      <PuzzlePlayer
        key={puzzle.id}
        puzzle={puzzle}
        onFinish={(r) => void onFinish(r.success)}
        lockSeconds={PUZZLE_LOCK_SECONDS}
        singleTry
        failNote={scheduled ? `Puzzle raté : il reviendra dans ${PUZZLE_RETRY_DAYS} jours.` : 'Puzzle raté.'}
      />
    </div>
  )
}
