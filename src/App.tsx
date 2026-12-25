import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { LeagueProvider, useLeague } from './data/context'
import { store } from './data/store'
import Home from './pages/Home'
import Seasons from './pages/Seasons'
import Settings from './pages/Settings'
import Stats from './pages/Stats'
import TournamentDetail from './pages/TournamentDetail'
import Tournaments from './pages/Tournaments'

function Layout() {
  const { session, run } = useLeague()
  return (
    <>
      <header className="top">
        <span className="brand">Liga Outer Rim</span>
        <nav>
          <NavLink to="/" end>Inicio</NavLink>
          <NavLink to="/torneos">Torneos</NavLink>
          <NavLink to="/estadisticas">Estadísticas</NavLink>
          <NavLink to="/temporadas">Temporadas</NavLink>
          <NavLink to="/ajustes">Ajustes</NavLink>
        </nav>
        {!store.demo && (session.name
          ? <button className="ghost" onClick={() => run(() => store.logout())}>Salir ({session.name.split(' ')[0]})</button>
          : <button className="ghost" onClick={() => run(() => store.login())}>Entrar con Google</button>)}
      </header>
      {store.demo && <p className="notice">Modo demo: los datos se guardan solo en este navegador hasta conectar Firebase.</p>}
      {!store.demo && session.name && !session.canEdit && <p className="notice">Tu cuenta no tiene permiso de admin: puedes ver, pero no editar.</p>}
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
      <footer>Proyecto de fans entre amigos, sin relación con Lucasfilm, Disney, Fuse Games ni Secret Mode.</footer>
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
