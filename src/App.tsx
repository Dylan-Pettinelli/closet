import {
  createHashRouter,
  Navigate,
  NavLink,
  Outlet,
  RouterProvider,
  ScrollRestoration,
  useLocation,
  useNavigationType,
} from 'react-router-dom'
import { Icon, type IconName } from './components/Icon'
import { ToastProvider } from './components/Toast'
import { ClosetPage } from './features/closet/ClosetPage'
import { AddItemPage } from './features/closet/AddItemPage'
import { ItemDetailPage } from './features/closet/ItemDetailPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { OutfitsPage } from './features/outfits/OutfitsPage'
import { BuilderPage } from './features/outfits/BuilderPage'
import { OutfitDetailPage } from './features/outfits/OutfitDetailPage'
import { LookNewPage } from './features/outfits/LookNewPage'
import { IdeasPage } from './features/ideas/IdeasPage'
import { BuildAroundPage } from './features/ideas/BuildAroundPage'
import { cx } from './lib/util'
import { useItems, useSettings } from './db/hooks'
import { needsBackup } from './features/settings/DataSection'

const TABS: { to: string; label: string; icon: IconName; match: string[] }[] = [
  { to: '/closet', label: 'Closet', icon: 'hanger', match: ['/closet', '/item'] },
  { to: '/outfits', label: 'Outfits', icon: 'outfits', match: ['/outfits', '/outfit/', '/looks'] },
  { to: '/build', label: 'Build', icon: 'build', match: ['/build'] },
  { to: '/ideas', label: 'Ideas', icon: 'sparkle', match: ['/ideas'] },
  { to: '/settings', label: 'Settings', icon: 'settings', match: ['/settings'] },
]

/** Full-screen flows hide the tab bar. */
const NO_TABS = ['/closet/add', '/looks/new']

function TabBar() {
  const { pathname } = useLocation()
  const settings = useSettings()
  const items = useItems()
  const remind = needsBackup(settings.lastBackupAt, (items?.length ?? 0) > 0)
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => {
        const active = t.match.some((m) => pathname.startsWith(m))
        return (
          <NavLink key={t.to} to={t.to} className={cx(active && 'active')} replace={active}>
            <span style={{ position: 'relative', display: 'flex' }}>
              <Icon name={t.icon} size={25} strokeWidth={active ? 2.1 : 1.7} />
              {t.to === '/settings' && remind && <span className="tab-dot" aria-label="Backup due" />}
            </span>
            {t.label}
          </NavLink>
        )
      })}
    </nav>
  )
}

function Shell() {
  const { pathname } = useLocation()
  const tabs = !NO_TABS.some((p) => pathname.startsWith(p))
  // Going back shouldn't replay the page entrance animation.
  const back = useNavigationType() === 'POP'
  return (
    <div className={cx('app', !tabs && 'no-tabs', back && 'nav-back')}>
      <Outlet />
      {tabs && <TabBar />}
      <ScrollRestoration />
    </div>
  )
}

const router = createHashRouter([
  {
    element: <Shell />,
    children: [
      { index: true, element: <Navigate to="/closet" replace /> },
      { path: 'closet', element: <ClosetPage /> },
      { path: 'closet/add', element: <AddItemPage /> },
      { path: 'item/:id', element: <ItemDetailPage /> },
      { path: 'outfits', element: <OutfitsPage /> },
      { path: 'build', element: <BuilderPage /> },
      { path: 'outfit/:id', element: <OutfitDetailPage /> },
      { path: 'looks/new', element: <LookNewPage /> },
      { path: 'ideas', element: <IdeasPage /> },
      { path: 'ideas/around/:id', element: <BuildAroundPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/closet" replace /> },
    ],
  },
])

export default function App() {
  return (
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  )
}
