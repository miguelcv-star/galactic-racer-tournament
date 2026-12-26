import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { PublishBar } from './components/PublishBar'
import { LeagueProvider, useLeague } from './data/context'
import Home from './pages/Home'
import Seasons from './pages/Seasons'
import Settings from './pages/Settings'
import Stats from './pages/Stats'
import TournamentDetail from './pages/TournamentDetail'
import Tournaments from './pages/Tournaments'

function Layout() {
  const { session } = useLeague()
  return (
    <>
      <header className="top">
        <span className="brand">Liga Outer Rim</span>
        <nav>
          <NavLink to="/" end>Inicio</NavLink>
          <NavLink to="/torneos">Torneos</NavLink>
          <NavLink to="/estadisticas">Estadísticas</NavLink>
          <NavLink to="/temporadas">Temporadas</NavLink>
          {/* Sin token no aparece; para activarlo se entra por la dirección #/ajustes. */}
          {session.canEdit && <NavLink to="/ajustes">Ajustes</NavLink>}
        </nav>
      </header>
      <PublishBar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/torneos" element={<Tournaments />} />
          <Route path="/torneos/:id" element={<TournamentDetail />} />
          <Route path="/estadisticas" element={<Stats />} />
          <Route path="/temporadas" element={<Seasons />} />
          <Route path="/ajustes" element={<Settings />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <footer>Proyecto de fans entre amigos, sin relación con Lucasfilm, Disney, Fuse Games ni Secret Mode. Las imágenes y logotipos del juego pertenecen a sus propietarios.</footer>
    </>
  )
}

export default function App() {
  return (
    <HashRouter>
      <LeagueProvider><Layout /></LeagueProvider>
    </HashRouter>
  )
}
