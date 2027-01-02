import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Database, Menu, RotateCcw, Search } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { accessReviewPath, catalogDetailPath, catalogReviewPath, detailPath, inspectPath, publicCatalogPath, publicDatasetPath, publicStatusPath, registerPath, submitPath, workspaces } from './routes'

const sectionRoutes: Record<string, string[]> = {
  datasetlist: [detailPath + '/', registerPath],
  collection: [submitPath + '/'],
  inspectqueue: [inspectPath + '/'],
  catalogadmin: [catalogDetailPath + '/', catalogReviewPath + '/'],
  accessqueue: [accessReviewPath + '/'],
  pubcatalog: [publicDatasetPath + '/'],
  pubrequest: [publicStatusPath + '/'],
}

function CatalogSearch({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery)
  const navigate = useNavigate()
  return <form className="portal-search" role="search" onSubmit={event => {
    event.preventDefault()
    const value = query.trim()
    navigate(publicCatalogPath + (value ? '?' + new URLSearchParams({ q: value }) : ''))
  }}>
    <Input value={query} onChange={event => setQuery(event.target.value)} aria-label="Cari katalog publik" placeholder="Cari dataset di katalog publik" />
    <Button type="submit"><Search /> Cari katalog</Button>
  </form>
}

export function Workspace({ children, reset }: { children: ReactNode; reset: () => boolean }) {
  const location = useLocation()
  const navigate = useNavigate()
  const workspace = workspaces.find(item => location.pathname.startsWith(item.base + '/')) ?? workspaces[1]
  const isPublic = workspace.key === 'public'
  const [menuOpen, setMenuOpen] = useState(false)
  const [resetMessage, setResetMessage] = useState('')
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(location.pathname)
  const drawerNavigation = useRef(false)
  useEffect(() => {
    if (previousPath.current === location.pathname) return
    previousPath.current = location.pathname
    main.current?.focus()
  }, [location.pathname])
  const searchQuery = location.pathname === publicCatalogPath ? new URLSearchParams(location.search).get('q') ?? '' : ''
  const navigation = (
    <nav aria-label="Navigasi ruang kerja" className="navigation">
      {workspace.groups.map(group => (
        <div key={group.title}>
          {group.title && <p className="nav-group">{group.title}</p>}
          {group.links.map(([label, route]) => {
            const path = workspace.base + '/' + route
            const inSection = sectionRoutes[route]?.some(section => section.endsWith('/')
              ? location.pathname.startsWith(section) : location.pathname === section)
            const isPage = location.pathname === path
            return <Link key={route} to={path} onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              drawerNavigation.current = menuOpen && path !== location.pathname
              setMenuOpen(false)
            }} aria-current={isPage ? 'page' : inSection ? 'location' : undefined}
              className={isPage || inSection ? 'active' : undefined}>
              {label}
            </Link>
          })}
        </div>
      ))}
    </nav>
  )

  return (
    <div className={isPublic ? 'portal' : 'operations'}>
      <a href="#main" className="skip-link" onClick={event => { event.preventDefault(); main.current?.focus() }}>Ke konten utama</a>
      <header className="masthead">
        {!isPublic && <div className="mobile-menu">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild><Button variant="ghost" size="icon" aria-label="Buka navigasi"><Menu /></Button></SheetTrigger>
            <SheetContent side="left" className="overflow-y-auto p-5" onCloseAutoFocus={event => {
              if (!drawerNavigation.current) return
              drawerNavigation.current = false
              event.preventDefault()
              main.current?.focus()
            }}>
              <SheetTitle>{workspace.title}</SheetTitle>
              <SheetDescription>Navigasi prototipe</SheetDescription>
              {navigation}
            </SheetContent>
          </Sheet>
        </div>}
        <Link className="brand" to={workspace.base + '/' + workspace.home}>
          <span className="brand-icon"><Database size={21} /></span>
          <span>DataHub<span className="brand-caption">Platform Data Institusional</span></span>
        </Link>
        <Badge variant="outline" className="demo-badge">Prototipe</Badge>
        <div className="persona">
          <span className="persona-name">{workspace.user}<small>Persona simulasi</small></span>
          <Select value={workspace.key} onValueChange={key => {
            const next = workspaces.find(item => item.key === key)
            if (next) navigate(next.base + '/' + next.home)
          }}>
            <SelectTrigger aria-label="Ganti persona demo"><SelectValue /></SelectTrigger>
            <SelectContent>{workspaces.map(item => <SelectItem key={item.key} value={item.key}>{item.role}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </header>
      {isPublic ? <div className="portal-nav">{navigation}</div> : <aside className="sidebar">
        <div className="workspace-context"><small>Workspace</small><strong>{workspace.title}</strong><span>Organisasi Nusantara · Simulasi</span></div>
        {navigation}
      </aside>}
      <main id="main" tabIndex={-1} ref={main}>
        <div className="content">
          {isPublic && <CatalogSearch key={searchQuery} initialQuery={searchQuery} />}
          {children}
        </div>
        <footer>
          <span>DataHub · Organisasi Nusantara · Data sintetis</span>
          <AlertDialog>
            <AlertDialogTrigger asChild><Button variant="ghost" size="sm"><RotateCcw /> Reset data demo</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reset data demo?</AlertDialogTitle>
                <AlertDialogDescription>Perubahan metadata, CSV, dan semua catatan alur kerja lokal akan dihapus. Data awal akan dipulihkan.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Batal</AlertDialogCancel>
                <AlertDialogAction onClick={() => setResetMessage(reset() ? 'Data awal dipulihkan.' : 'Reset gagal. Coba lagi.')}>Reset data</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <span className="sr-only" role="status">{resetMessage}</span>
          {resetMessage && <span aria-hidden="true">{resetMessage}</span>}
        </footer>
      </main>
    </div>
  )
}
