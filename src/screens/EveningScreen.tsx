import { useCallback, useEffect, useMemo, useState } from 'react'
import { BLOCK_MINUTES, EVENINGS_PER_WEEK, LAZY_PUZZLES } from '../config/evening'
import { db } from '../db/db'
import { sessionDay } from '../program/day'
import { eveningsOfWeek, isLondonEvening, type EveningRecord } from '../program/evening'
import { LinesBlock } from '../program/LinesBlock'
import { TacticsBlock } from '../program/TacticsBlock'
import { linesOfWeek, orphanLines, programWeeks, weekOf } from '../program/weeks'
import { loadRepertoire } from '../repertoire/load'
import type { RepLine } from '../repertoire/parse'
import { repMoveLabel } from '../trainer/LinePlayer'

/** `day` is fixed when the session starts, even if it runs past 4 am. */
type State =
  | { kind: 'menu' }
  | { kind: 'tactics'; day: string; lazy: boolean }
  | { kind: 'lines'; day: string }
  | { kind: 'london'; day: string }
  | { kind: 'end'; day: string }

function EveningDots({ done }: { done: number }) {
  return (
    <div className="evening-dots" aria-hidden="true">
      {Array.from({ length: EVENINGS_PER_WEEK }, (_, i) => (
        <span key={i} className={i < done ? 'done' : ''} />
      ))}
    </div>
  )
}

function lineLabel(line: RepLine): string {
  return line.moves.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.` : '') + repMoveLabel(m)).join(' ')
}

export function EveningScreen({ onGoToPuzzles }: { onGoToPuzzles: () => void }) {
  const { lines, error } = useMemo(() => {
    try {
      return { lines: loadRepertoire().lines, error: null }
    } catch (e) {
      return { lines: [] as RepLine[], error: e instanceof Error ? e.message : String(e) }
    }
  }, [])
  const orphans = useMemo(() => orphanLines(programWeeks, lines), [lines])
  const [evenings, setEvenings] = useState<EveningRecord[] | null>(null)
  const [state, setState] = useState<State>({ kind: 'menu' })
  const [londonTicked, setLondonTicked] = useState(false)

  const reload = useCallback(async () => setEvenings(await db.evenings.toArray()), [])
  useEffect(() => {
    void reload()
  }, [reload])

  const day = state.kind === 'menu' ? sessionDay(Date.now()) : state.day
  const week = weekOf(programWeeks, day)
  const weekLines = useMemo(() => linesOfWeek(week, lines), [week, lines])

  if (error) return <p className="error">Impossible de lire le répertoire : {error}</p>
  if (!evenings) return <p className="muted">Chargement…</p>

  const quit = () => setState({ kind: 'menu' })
  const done = eveningsOfWeek(evenings, day).length

  function start(lazy: boolean) {
    setLondonTicked(false)
    setState({ kind: 'tactics', day: sessionDay(Date.now()), lazy })
  }

  /** The evening counts once the end is reached, at most once per day. */
  async function complete(london = false) {
    const prev = await db.evenings.get(day)
    await db.evenings.put({ day, completedAt: prev?.completedAt ?? Date.now(), london: london || (prev?.london ?? false) })
    await reload()
    setState({ kind: 'end', day })
  }

  if (state.kind === 'tactics') {
    const afterTactics = () => {
      if (state.lazy) void complete()
      else setState({ kind: isLondonEvening(evenings, day) ? 'london' : 'lines', day })
    }
    return <TacticsBlock day={day} lazy={state.lazy} onDone={afterTactics} onQuit={quit} onGoToPuzzles={onGoToPuzzles} />
  }

  if (state.kind === 'lines') {
    return <LinesBlock day={day} title={week.titre} lines={weekLines} onDone={() => void complete()} onQuit={quit} />
  }

  if (state.kind === 'london') {
    return (
      <div className="trainer-menu" data-testid="london">
        <h2>Bloc 2 · Londres sur Chessable, {BLOCK_MINUTES} min</h2>
        <p className="muted">Ce soir, révise ton Système de Londres sur Chessable, puis reviens ici.</p>
        <p>
          <label>
            <input type="checkbox" checked={londonTicked} onChange={(e) => setLondonTicked(e.target.checked)} data-testid="london-check" /> C’est fait
          </label>
        </p>
        <div className="create-row">
          <button className="primary" onClick={() => void complete(londonTicked)} data-testid="london-done">Terminer</button>
          <button onClick={quit}>Arrêter la séance</button>
        </div>
      </div>
    )
  }

  if (state.kind === 'end') {
    return (
      <div className="trainer-menu" data-testid="evening-end">
        <h2>C’est fini pour ce soir</h2>
        <EveningDots done={done} />
        <p>
          <strong>{done}</strong> soir(s) fait(s) cette semaine, sur {EVENINGS_PER_WEEK}.
        </p>
        <button className="primary" onClick={quit}>Retour</button>
      </div>
    )
  }

  const notStarted = day < week.debut
  return (
    <div className="deck-page">
      <header className="deck-header">
        <h2>Séance du soir</h2>
        <p className="muted" data-testid="week-title">
          Semaine {week.semaine} · {week.titre} · {weekLines.length} lignes
          {notStarted && ` · commence le ${week.debut.split('-').reverse().join('/')}`}
        </p>
      </header>

      <div className="start-panel">
        <div>
          <div className="muted small">Cette semaine</div>
          <div className="start-panel-title" data-testid="evenings-done">
            {done} soir(s) fait(s) sur {EVENINGS_PER_WEEK}
          </div>
          <EveningDots done={done} />
        </div>
        <div className="start-panel-actions">
          <button className="primary big" onClick={() => start(false)} data-testid="start-evening">
            Séance du soir
            <span className="btn-sub">
              {BLOCK_MINUTES} min de tactique, {BLOCK_MINUTES} min {isLondonEvening(evenings, day) ? 'de Londres' : 'de lignes'}
            </span>
          </button>
          <button onClick={() => start(true)} data-testid="start-lazy">Soir de flemme ({LAZY_PUZZLES} puzzles)</button>
        </div>
      </div>

      {orphans.length > 0 && (
        <div data-testid="orphans">
          <p>{orphans.length} ligne(s) de ton répertoire n’appartiennent à aucune semaine de seances.json :</p>
          <ul className="muted small">
            {orphans.map((l) => (
              <li key={l.id}>
                {l.opening} : {lineLabel(l)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
