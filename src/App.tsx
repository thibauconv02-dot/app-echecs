import { useState } from 'react'
import { FreePlayScreen } from './screens/FreePlayScreen'
import { AboutScreen } from './screens/AboutScreen'
import { GamesScreen } from './screens/GamesScreen'
import { GameViewScreen } from './screens/GameViewScreen'
import { PuzzlesScreen } from './screens/PuzzlesScreen'
import { EveningScreen } from './screens/EveningScreen'
import { TrainerScreen } from './screens/TrainerScreen'
import { BatchStatus } from './components/BatchStatus'
import { SoundToggle } from './components/SoundToggle'

type Tab = 'evening' | 'trainer' | 'puzzles' | 'free' | 'games' | 'about'

const TABS: { id: Tab; label: string }[] = [
  { id: 'evening', label: 'Séance du soir' },
  { id: 'trainer', label: 'Réviser mes ouvertures' },
  { id: 'puzzles', label: 'Puzzles' },
  { id: 'games', label: 'Mes parties' },
  { id: 'free', label: 'Jeu libre' },
  { id: 'about', label: 'À propos' },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('evening')
  const [openGame, setOpenGame] = useState<string | null>(null)
  return (
    <div className="app">
      <nav className="tabs">
        <span className="brand">
          <span className="brand-icon">♞</span>
          Entraîneur d’échecs
        </span>
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => {
              setTab(t.id)
              if (t.id === 'games') setOpenGame(null)
            }}>
            {t.label}
          </button>
        ))}
        <span className="spacer" />
        <BatchStatus />
        <SoundToggle />
      </nav>
      <main>
        {tab === 'games' && !openGame && <GamesScreen onOpen={setOpenGame} />}
        {tab === 'games' && openGame && <GameViewScreen gameId={openGame} onBack={() => setOpenGame(null)} />}
        {tab === 'evening' && <EveningScreen onGoToPuzzles={() => setTab('puzzles')} />}
        {tab === 'trainer' && <TrainerScreen />}
        {tab === 'puzzles' && (
          <PuzzlesScreen
            onOpenGame={(id) => {
              setOpenGame(id)
              setTab('games')
            }}
          />
        )}
        {tab === 'free' && <FreePlayScreen />}
        {tab === 'about' && <AboutScreen />}
      </main>
    </div>
  )
}
