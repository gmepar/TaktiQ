import { useEffect, useRef, useState } from 'react'
import {
  Boxes, Check, CirclePlay, CircleStop, Cpu, Gauge, LoaderCircle, Menu,
  Moon, PanelLeftClose, PanelLeftOpen, Play, Sun, RotateCcw, MessageSquareText, ThermometerSun,
  TriangleAlert, Volume2, VolumeX, WifiOff, X,
} from 'lucide-react'
import { ask, useMonitoring } from './api'
import { useAlarm } from './audio'
import { detectMode, localized, scenarios } from './content'
import Chat from './Chat'
import Dashboard from './Dashboard'
import Devices from './Devices'
import Studio from './Studio'

const compactLayout = window.matchMedia('(max-width: 1000px)')

const views = [
  { id: 'dashboard', icon: Gauge, title: 'მონიტორინგი' },
  { id: 'devices', icon: Boxes, title: 'მოწყობილობები' },
  { id: 'chat', icon: MessageSquareText, title: 'AI ასისტენტი' },
  // not in the menu; the chat opens it when it generates a device (and #studio still works)
  { id: 'studio', icon: Cpu, title: 'ჰარდვეარის სტუდია', hidden: true },
]

// The presenter's one-click story: calm plant, the cyclone jams, the AI explains what to do
const storyQuestion = 'ციკლონი #1 გაჩერდა. რა მოხდა და რა გავაკეთოთ ახლავე?'
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const simulations = [
  { id: 'jam', title: 'გაჭედვა', icon: CircleStop },
  { id: 'overheat', title: 'გადახურება', icon: ThermometerSun },
  { id: 'reset', title: 'აღდგენა', icon: RotateCcw },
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

function Sidebar({ collapsed, toggle, critical, connection, close, view, navigate, launch, loading, simulate, simulating, story, runStory }) {
  const status = critical ? 'კრიტიკული განგაში' : 'სისტემა ნორმაშია'
  const switchLabel = collapsed ? 'მენიუს გაშლა' : 'მენიუს დაკეცვა'
  return <aside className="navigation flex flex-col">
    <div className="brand flex items-center gap-3">
      <div className="logo" title={status}><i/><i/><i/><i/><i/>
        <span className={'dot ' + (critical ? 'red' : 'green')}/>
      </div>
      <div className="rail-label">
        <strong>TaktiQ</strong>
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
        {views.filter(item => !item.hidden).map(({ id, icon: Icon, title }) => <button key={id} className="nav-button"
          title={title} aria-label={title} aria-current={view === id ? 'page' : undefined}
          onClick={() => navigate(id)}>
          <Icon size={18} /><span className="rail-label">{title}</span>
        </button>)}
      </nav>
      <div className="quick">
        <h2 className="rail-label">სწრაფი სცენარები</h2>
        {scenarios.map(({ icon: Icon, title }, index) => <button key={title} className="quick-link"
          title={title} aria-label={title} disabled={loading} onClick={() => launch(index)}>
          <Icon size={16}/><span className="rail-label">{title}</span>
        </button>)}
      </div>
      <div className="mt-auto pt-5">
        {connection === 'offline' && <div className="offline flex items-center gap-2" title="დემო მონაცემები">
          <WifiOff size={15}/><span className="rail-label">დემო მონაცემები</span>
        </div>}
        <section className="demo">
          <h2 className="rail-label"><CirclePlay size={16}/>დემო მართვა</h2>
          <button className="story" title="დემოს გაშვება" aria-label="დემოს გაშვება" disabled={story || loading || !!simulating}
            onClick={runStory}>
            {story ? <LoaderCircle size={16} className="animate-spin"/> : <Play size={16}/>}
            <span className="rail-label">{story ? 'დემო მიმდინარეობს' : 'დემოს გაშვება'}</span>
          </button>
          <div className="demo-buttons grid grid-cols-3 gap-1.5">
            {simulations.map(({ id, title, icon: Icon }) => <button key={id}
              title={title} aria-label={title} disabled={!!simulating || story} onClick={() => simulate(id)}>
              {simulating === id ? <LoaderCircle size={16} className="animate-spin"/> : <Icon size={16}/>}
              <span className="rail-label">{title}</span>
            </button>)}
          </div>
        </section>
      </div>
    </div>
  </aside>
}

function pageFromHash() {
  const id = location.hash.slice(1).split('/')[0]
  return views.some(item => item.id === id) ? id : 'chat'
}

function App() {
  const { data, connection, simulate, simulating } = useMonitoring()
  const critical = data.devices.filter(device => device.status === 'critical')
  const level = critical.length ? 'critical' : data.devices.some(device => device.status === 'warning') ? 'warning' : 'normal'
  const alarm = useAlarm(critical.map(device => device.id).join(','))
  // one page per menu item: the chat, the live dashboard, the devices or the hardware studio
  // the address keeps the page (#dashboard, #devices/cyclone-01), so a link can open one directly
  const [view, setView] = useState(() => pageFromHash())
  const [deviceId, setDeviceId] = useState(() => view === 'devices' && location.hash.split('/')[1] || null)
  const [mobile, setMobile] = useState(compactLayout.matches)
  const [collapsed, setCollapsed] = useState(false)
  const [menu, setMenu] = useState(false)
  const [blueprint, setBlueprint] = useState(null)
  const panelScroll = useRef(null)
  const latest = useRef(data)
  latest.current = data
  const [story, setStory] = useState(false)
  const [messages, setMessages] = useState([])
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
    if (view === 'studio' || view === 'devices') panelScroll.current?.scrollTo(0, 0)
  }, [blueprint, view, deviceId])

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

  function navigate(next) {
    setView(next)
    setDeviceId(null)
    setMenu(false)
    history.replaceState(null, '', next === 'chat' ? location.pathname : '#' + next)
  }

  function openDevice(id) {
    setDeviceId(id)
    history.replaceState(null, '', '#devices' + (id ? '/' + id : ''))
  }

  function displayBlueprint(result) {
    setBlueprint(result)
    navigate('studio')
  }

  async function send(text, selected = 'auto', sample = false) {
    const prompt = text.trim()
    if (!prompt || loading) return
    const mode = selected === 'auto' ? detectMode(prompt) : selected
    if (!sample) navigate('chat')
    setLoading(true)
    setMessages(previous => [...previous, { prompt }])
    const response = await ask(prompt, mode, latest.current)
    setMessages(previous => [...previous, { ...response, mode }])
    if (mode === 'builder') setBlueprint(response.result)
    setLoading(false)
  }

  function launch(index, sample = false) {
    const { prompt, mode } = scenarios[index]
    send(prompt, mode, sample)
  }

  function resetChat() {
    setMessages([])
    setBlueprint(null)
  }

  async function runDemo(type) {
    setMenu(false)
    await simulate(type)
    setNotice(({ reset: 'ციკლონი აღდგენილია', jam: 'გაჭედვის სიმულაცია', overheat: 'გადახურების სიმულაცია' })[type])
  }

  async function runStory() {
    if (story || loading) return
    setStory(true)
    setMenu(false)
    resetChat()
    navigate('dashboard')
    try {
      await simulate('reset')
      await wait(2500)
      await simulate('jam')
      await wait(3500)
      await send(storyQuestion, 'analytics')
    } finally {
      setStory(false)
    }
  }

  const isCritical = critical.length > 0
  const page = views.find(item => item.id === view)
  const tools = <div className="header-tools ml-auto flex items-center">
    {themeButton}
    {!isCritical && <span className="main-sound"><SoundButton alarm={alarm}/></span>}
  </div>
  return <div className="app flex flex-col">
    {isCritical && <AlertBanner devices={critical} alerts={data.recent_alerts} alarm={alarm}/>}
    <div className={['shell', collapsed && 'collapsed', menu && 'menu-open'].filter(Boolean).join(' ')}>
      {menu && <button className="scrim" aria-label="მენიუს დახურვა" onClick={() => setMenu(false)}/>}
      <Sidebar collapsed={collapsed} toggle={() => setCollapsed(!collapsed)} critical={isCritical}
        close={() => setMenu(false)} view={view} navigate={navigate} launch={launch} loading={loading}
        simulate={runDemo} simulating={simulating} connection={connection} story={story} runStory={runStory}/>
      <div className="mobile-bar items-center gap-2">
        <button className="icon-button" aria-label="მენიუს გახსნა" onClick={() => setMenu(true)}><Menu size={20}/></button>
        <strong>TaktiQ</strong>
        <span className={'dot ' + (isCritical ? 'red' : 'green')}/>
        <div className="ml-auto flex items-center">
          {connection === 'offline' && <span className="offline">დემო მონაცემები</span>}
          {themeButton}
          {!isCritical && <SoundButton alarm={alarm}/>}
        </div>
      </div>
      {view === 'chat'
        ? <Chat {...{ messages, loading, send, launch, displayBlueprint, resetChat, level, tools }}
            openDashboard={() => navigate('dashboard')}/>
        : <main className="workspace flex min-h-0 min-w-0 flex-col">
          <header className="pane-header">
            <h2 className="page-title flex items-center gap-2.5"><page.icon size={17}/>{page.title}</h2>
            {tools}
          </header>
          <div ref={panelScroll} className="panel-scroll min-h-0 flex-1 overflow-y-auto" key={view}>
            {view === 'dashboard'
              ? <Dashboard data={data} connection={connection} theme={theme}/>
              : view === 'devices'
              ? <Devices devices={data.devices} connection={connection} selected={deviceId} open={openDevice}/>
              : <Studio blueprint={blueprint} loading={loading} sample={() => launch(0, true)}
                  openChat={() => navigate('chat')}/>}
          </div>
        </main>}
    </div>
    {notice && <div role="status" className="toast flex items-center gap-2"><Check size={16}/>{notice}</div>}
  </div>
}

export default App
