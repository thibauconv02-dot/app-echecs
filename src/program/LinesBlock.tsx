import { useEffect, useState } from 'react'
import { BLOCK_MINUTES } from '../config/evening'
import { db } from '../db/db'
import type { RepLine } from '../repertoire/parse'
import { LinePlayer } from '../trainer/LinePlayer'
import type { LineReview } from '../trainer/schedule'
import { dayStart } from './day'
import { nextLine, reviewLine } from './evening'
import { formatCountdown, useCountdown } from './useCountdown'

interface Props {
  day: string
  title: string
  lines: RepLine[]
  onDone: () => void
  onQuit: () => void
}

interface Deck {
  reviews: Map<string, LineReview>
  plays: Map<string, number> // times played tonight
  current: RepLine | null
}

/** Block 2 until exercises B and C exist: recite the lines of the week. */
export function LinesBlock({ day, title, lines, onDone, onQuit }: Props) {
  const [endsAt] = useState(() => Date.now() + BLOCK_MINUTES * 60_000)
  const left = useCountdown(endsAt)
  const [deck, setDeck] = useState<Deck | null>(null)
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    let cancelled = false
    void db.lineReviews.toArray().then((rs) => {
      if (cancelled) return
      const reviews = new Map(rs.map((r) => [r.lineId, r]))
      const plays = new Map<string, number>()
      setDeck({ reviews, plays, current: nextLine(lines, reviews, plays) })
    })
    return () => {
      cancelled = true
    }
  }, [lines])

  if (!deck) return <p className="muted">Chargement…</p>
  const { current, plays } = deck
  if (!current) {
    return (
      <div className="toolbar">
        <span className="muted">Aucune ligne trouvée pour cette semaine.</span>
        <button className="primary" onClick={onDone}>Terminer</button>
      </div>
    )
  }
  const played = plays.get(current.id) ?? 0

  async function onFinish(success: boolean) {
    const line = current!
    const reviews = new Map(deck!.reviews)
    // Only the first try of the evening is recorded.
    if (!played) reviews.set(line.id, reviewLine(reviews.get(line.id), line.id, success, dayStart(day), Date.now()))
    setDeck({ ...deck!, reviews })
    setFinished(true)
    if (!played) await db.lineReviews.put(reviews.get(line.id)!)
  }

  function next() {
    if (left === 0) return onDone()
    const nextPlays = new Map(plays).set(current!.id, played + 1)
    setDeck({ ...deck!, plays: nextPlays, current: nextLine(lines, deck!.reviews, nextPlays) })
    setFinished(false)
  }

  return (
    <div>
      <div className="toolbar">
        <strong>Bloc 2 · Mes lignes de la semaine</strong>
        <span className="muted" data-testid="block-progress">{left > 0 ? formatCountdown(left) : 'Temps écoulé : dernière ligne'}</span>
        <span className="muted">{title}</span>
        {finished && (
          <button className="primary" onClick={next} data-testid="evening-next" autoFocus>
            {left === 0 ? 'Terminer' : 'Ligne suivante →'}
          </button>
        )}
        <button onClick={onQuit}>Arrêter la séance</button>
      </div>
      <LinePlayer key={`${current.id}#${played}`} line={current} onFinish={(ok) => void onFinish(ok)} />
    </div>
  )
}
