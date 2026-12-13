import { useEffect, useRef, useState } from 'react'
import {
  Boxes, Calculator, CalendarClock, Check, Gauge, Menu, Moon, PanelLeftClose, PanelLeftOpen, Settings, Sun, MessageSquareText,
  TriangleAlert, Volume2, VolumeX, Wallet, X,
} from 'lucide-react'
import { ask, useMonitoring } from './api'
import { useAlarm } from './audio'
import { deviceChat, localized, scenarios } from './content'
import Chat from './Chat'
import Dashboard, { roles } from './Dashboard'
import Devices from './Devices'
import Finance from './Finance'
import Forecast from './Forecast'
import Simulation from './roles/Simulation'

const compactLayout = window.matchMedia('(max-width: 1000px)')
// Shown at the bottom of the sidebar; a placeholder until the app has sign-in.
const USER_NAME = 'გიორგი ბერიძე'
// The landing page: served at / in production (the app lives at /app/), a static file in dev.
const HOME = import.meta.env.DEV ? '/landing/index.html' : '/'

// The pages; the first one is the default (served at the bare URL).
// The sidebar lists them in this order, except the assistant, which sits pinned at its bottom.
const views = [
  { id: 'dashboard', icon: Gauge, title: 'მონიტორინგი' },
  { id: 'devices', icon: Boxes, title: 'მოწყობილობები' },
  { id: 'forecast', icon: CalendarClock, title: 'პროგნოზი' },
  { id: 'simulation', icon: Calculator, title: 'პრობლემების სიმულაცია' },
  { id: 'finance', icon: Wallet, title: 'ფინანსური მიმოხილვა' },
  { id: 'chat', icon: MessageSquareText, title: 'AI ასისტენტი' },
]


function SoundButton({ alarm }) {
  const Icon = alarm.muted ? VolumeX : Volume2
  const title = alarm.muted ? 'ხმის ჩართვა' : 'ხმის გამორთვა'
  return <button className="icon-button" aria-label={title} title={title} onClick={alarm.toggleSound}>
    <Icon size={18} />
  </button>
}

function AlertBanner({ devices, alerts, alarm }) {
  return <div className="alert-banner flex items-center justify-center gap-3" role="alert">
    <TriangleAlert className="shrink-0" size={19} />
    <div>
      {devices.map(device => {
        const alert = alerts.find(item => item.severity === 'critical' &&
          (item.device_name_ka === device.name_ka || device.name_ka.startsWith(item.device_name_ka + ' ')))
        const message = alert?.message_ka || 'კრიტიკული განგაში — ' + device.name_ka
        return <p key={device.id}>{localized(message)}</p>
      })}
    </div>
    <SoundButton alarm={alarm} />
  </div>
}

function Sidebar({ collapsed, toggle, critical, close, view, role, navigate }) {
  const status = critical ? 'კრიტიკული განგაში' : 'სისტემა ნორმაშია'
  const switchLabel = collapsed ? 'მენიუს გაშლა' : 'მენიუს დაკეცვა'
  const pageButton = ({ id, icon: Icon, title }) => <button key={id} className="nav-button" title={title} aria-label={title}
    aria-current={view === id && (id !== 'dashboard' || role === 'live') ? 'page' : undefined}
    onClick={() => navigate(id)}>
    <Icon size={18} /><span className="rail-label">{title}</span>
  </button>
  const roleButton = ({ id, icon: Icon, label }) => <button key={id} className="nav-button" title={label} aria-label={label}
    aria-current={view === 'dashboard' && role === id ? 'page' : undefined}
    onClick={() => navigate('dashboard', id)}>
    <Icon size={18} /><span className="rail-label">{label}</span>
  </button>
  // the role views (Engineer) sit right under Devices
  const menu = views.filter(page => page.id !== 'chat')
    .flatMap(page => page.id === 'devices' ? [pageButton(page), ...roles.map(roleButton)] : [pageButton(page)])
  return <aside className="navigation flex flex-col">
    <div className="brand flex items-center gap-3">
      <a className="logo" href={HOME} title="მთავარი გვერდი" aria-label="მთავარი გვერდი"><i/><i/><i/><i/><i/>
        <span className={'dot ' + (critical ? 'red' : 'green')}/>
      </a>
      <div className="rail-label">
        <a className="home-link" href={HOME}><strong>TaktiQ</strong></a>
        <div className="health flex items-center gap-1.5">
          <span className={'dot ' + (critical ? 'red' : 'green')} />{status}
        </div>
      </div>
      <button className="rail-toggle icon-button ml-auto" aria-label={switchLabel} title={switchLabel} onClick={toggle}>
        {collapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}
      </button>
      <button className="close-menu icon-button ml-auto" aria-label="მენიუს დახურვა" onClick={close}><X size={18}/></button>
    </div>
    <div className="rail-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">
      <nav className="flex flex-col gap-1" aria-label="ხედის არჩევა">
        {menu}
      </nav>
      <nav className="nav-bottom flex flex-col gap-1" aria-label="AI ასისტენტი">
        {pageButton(views.find(page => page.id === 'chat'))}
      </nav>
      <div className="user-row flex items-center gap-2">
        <span className="user-name rail-label" title={USER_NAME}>{USER_NAME}</span>
        <button className="icon-button ml-auto" aria-label="პარამეტრები" title="პარამეტრები"><Settings size={18}/></button>
      </div>
    </div>
  </aside>
}

function pageFromHash() {
  const id = location.hash.slice(1).split('/')[0]
  return views.some(item => item.id === id) ? id : views[0].id
}

function roleFromHash() {
  const id = location.hash.slice(1).split('/')[1]
  return roles.some(role => role.id === id) ? id : 'live'
}

function App() {
  const { data, connection } = useMonitoring()
  const critical = data.devices.filter(device => device.status === 'critical')
  const level = critical.length ? 'critical' : data.devices.some(device => device.status === 'warning') ? 'warning' : 'normal'
  const alarm = useAlarm(critical.map(device => device.id).join(','))
  // one page per menu item: the chat, the live dashboard or the devices log
  // the address keeps the page (#dashboard, #devices/cyclone-01), so a link can open one directly
  const [view, setView] = useState(() => pageFromHash())
  const [dashboardRole, setDashboardRole] = useState(() => view === 'dashboard' ? roleFromHash() : 'live')
  const [deviceId, setDeviceId] = useState(() => view === 'devices' && location.hash.split('/')[1] || null)
  const [, setMobile] = useState(compactLayout.matches)
  const [collapsed, setCollapsed] = useState(false)
  const [menu, setMenu] = useState(false)
  const panelScroll = useRef(null)
  const latest = useRef(data)
  latest.current = data
  const [messages, setMessages] = useState(deviceChat)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')
  // index.html sets the theme before the first paint; light unless dark was picked
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    document.documentElement.dataset.theme = next
    localStorage.setItem('taktiq-theme', next)
  }
  const themeLabel = theme === 'light' ? 'მუქი თემა' : 'ნათელი თემა'
  const themeButton = <button className="icon-button" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
    {theme === 'light' ? <Moon size={18}/> : <Sun size={18}/>}
  </button>

  useEffect(() => {
    if (view === 'devices') panelScroll.current?.scrollTo(0, 0)
  }, [view, deviceId])

  useEffect(() => {
    function resize(event) {
      setMobile(event.matches)
      setMenu(false)
    }
    compactLayout.addEventListener('change', resize)
    return () => compactLayout.removeEventListener('change', resize)
  }, [])

  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        setMenu(false)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2600)
    return () => clearTimeout(timer)
  }, [notice])

  function navigate(next, role = 'live') {
    setView(next)
    if (next === 'dashboard') setDashboardRole(role)
    setDeviceId(null)
    setMenu(false)
    const hash = next === 'dashboard'
      ? role === 'live' ? location.pathname : '#dashboard/' + role
      : '#' + next
    history.replaceState(null, '', hash)
  }

  function openDevice(id) {
    setDeviceId(id)
    history.replaceState(null, '', '#devices' + (id ? '/' + id : ''))
  }

  // from a Monitoring card straight to that device's page
  function showDevice(id) {
    navigate('devices')
    openDevice(id)
  }

  async function send(text) {
    const prompt = text.trim()
    if (!prompt || loading) return
    navigate('chat')
    setLoading(true)
    setMessages(previous => [...previous, { prompt }])
    const response = await ask(prompt, latest.current)
    setMessages(previous => [...previous, response])
    setLoading(false)
  }

  function launch(index) {
    const { prompt } = scenarios[index]
    send(prompt)
  }

  function resetChat() {
    setMessages([])
  }


  const isCritical = critical.length > 0
  // a role page is titled by its role; the header icon stays the section's
  const page = views.find(item => item.id === view)
  const pageTitle = view === 'dashboard' && roles.find(item => item.id === dashboardRole)?.label || page.title
  const tools = <div className="header-tools ml-auto flex items-center">
    {themeButton}
    {!isCritical && <span className="main-sound"><SoundButton alarm={alarm}/></span>}
  </div>
  return <div className="app flex flex-col">
    {isCritical && <AlertBanner devices={critical} alerts={data.recent_alerts} alarm={alarm}/>}
    <div className={['shell', collapsed && 'collapsed', menu && 'menu-open'].filter(Boolean).join(' ')}>
      {menu && <button className="scrim" aria-label="მენიუს დახურვა" onClick={() => setMenu(false)}/>}
      <Sidebar collapsed={collapsed} toggle={() => setCollapsed(!collapsed)} critical={isCritical}
        close={() => setMenu(false)} view={view} role={dashboardRole} navigate={navigate}/>
      <div className="mobile-bar items-center gap-2">
        <button className="icon-button" aria-label="მენიუს გახსნა" onClick={() => setMenu(true)}><Menu size={20}/></button>
        <a className="home-link" href={HOME}><strong>TaktiQ</strong></a>
        <span className={'dot ' + (isCritical ? 'red' : 'green')}/>
        <div className="ml-auto flex items-center">
          {connection === 'offline' && <span className="offline">დემო მონაცემები</span>}
          {themeButton}
          {!isCritical && <SoundButton alarm={alarm}/>}
        </div>
      </div>
      {view === 'chat'
        ? <Chat {...{ messages, loading, send, launch, resetChat, level, tools }}
            openDashboard={() => navigate('dashboard')}/>
        : <main className="workspace flex min-h-0 min-w-0 flex-col">
          <header className="pane-header">
            <h2 className="page-title flex items-center gap-2.5"><page.icon size={17}/>{pageTitle}</h2>
            {tools}
          </header>
          <div ref={panelScroll} className="panel-scroll min-h-0 flex-1 overflow-y-auto"
            key={view === 'dashboard' ? view + '/' + dashboardRole : view}>
            {view === 'dashboard'
              ? <Dashboard data={data} connection={connection} theme={theme}
                  role={dashboardRole} openRole={role => navigate('dashboard', role)} openDevice={showDevice}
                  onNotify={setNotice}/>
              : view === 'finance'
              ? <Finance/>
              : view === 'forecast'
              ? <Forecast devices={data.devices}/>
              : view === 'simulation'
              ? <Simulation onNotify={setNotice}/>
              : <Devices devices={data.devices} connection={connection} theme={theme} selected={deviceId} open={openDevice}/>}
          </div>
        </main>}
    </div>
    {notice && <div role="status" className="toast flex items-center gap-2"><Check size={16}/>{notice}</div>}
  </div>
}

export default App
