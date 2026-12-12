import { useEffect, useRef, useState } from 'react'
import {
  Check, CirclePlay, CircleStop, Cpu, Gauge, LoaderCircle, Maximize2, Menu, MessageSquare,
  Minimize2, PanelLeftClose, PanelLeftOpen, RotateCcw, Sparkles, ThermometerSun,
  TriangleAlert, Volume2, VolumeX, WifiOff, X,
} from 'lucide-react'
import { ask, useMonitoring } from './api'
import { useAlarm } from './audio'
import { detectMode, localized, panels, scenarios } from './content'
import Chat from './Chat'
import Dashboard from './Dashboard'
import Studio from './Studio'

const compactLayout = window.matchMedia('(max-width: 1000px)')

const views = [
  { id: 'split', icon: Sparkles, title: 'AI სამუშაო სივრცე' },
  { id: 'dashboard', icon: Gauge, title: 'ლაივ მონიტორინგი' },
  { id: 'studio', icon: Cpu, title: 'ჰარდვეარის სტუდია' },
]

const simulations = [
  { id: 'jam', title: 'გაჭედვა', icon: CircleStop, color: 'orange' },
  { id: 'overheat', title: 'გადახურება', icon: ThermometerSun, color: 'red' },
  { id: 'reset', title: 'აღდგენა', icon: RotateCcw, color: 'green' },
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

function Sidebar({ collapsed, toggle, critical, connection, close, view, navigate, launch, loading, simulate, simulating }) {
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
        {views.map(({ id, icon: Icon, title }) => <button key={id} className="nav-button"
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
          <div className="demo-buttons grid grid-cols-3 gap-1.5">
            {simulations.map(({ id, title, icon: Icon, color }) => <button key={id} className={color}
              title={title} aria-label={title} disabled={!!simulating} onClick={() => simulate(id)}>
              {simulating === id ? <LoaderCircle size={16} className="animate-spin"/> : <Icon size={16}/>}
              <span className="rail-label">{title}</span>
            </button>)}
          </div>
        </section>
      </div>
    </div>
  </aside>
}

function App() {
  const { data, connection, simulate, simulating } = useMonitoring()
  const critical = data.devices.filter(device => device.status === 'critical')
  const alarm = useAlarm(critical.map(device => device.id).join(','))
  const [view, setView] = useState('split')
  const [panel, setPanel] = useState('dashboard')
  const [mobileChat, setMobileChat] = useState(true)
  const [mobile, setMobile] = useState(compactLayout.matches)
  const [collapsed, setCollapsed] = useState(false)
  const [menu, setMenu] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [blueprint, setBlueprint] = useState(null)
  const panelScroll = useRef(null)
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (panel === 'studio') panelScroll.current?.scrollTo(0, 0)
  }, [blueprint, panel])

  useEffect(() => {
    function resize(event) {
      setMobile(event.matches)
      setMenu(false)
      setExpanded(false)
    }
    compactLayout.addEventListener('change', resize)
    return () => compactLayout.removeEventListener('change', resize)
  }, [])

  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        setExpanded(false)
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
    if (next !== 'split') setPanel(next)
    setExpanded(false)
    setMenu(false)
    setMobileChat(next === 'split')
  }

  function showPanel(next) {
    setPanel(next)
    if (view !== 'split') setView(next)
    setMobileChat(false)
  }

  function displayBlueprint(result) {
    setBlueprint(result)
    showPanel('studio')
  }

  async function send(text, selected = 'auto', sample = false) {
    const prompt = text.trim()
    if (!prompt || loading) return
    const mode = selected === 'auto' ? detectMode(prompt) : selected
    if (!sample) navigate('split')
    setLoading(true)
    setMessages(previous => [...previous, { prompt }])
    const response = await ask(prompt, mode, data)
    setMessages(previous => [...previous, { ...response, mode }])
    if (mode === 'builder') setBlueprint(response.result)
    const next = mode === 'builder' ? 'studio' : 'dashboard'
    setPanel(next)
    setView(previous => previous === 'split' ? previous : next)
    setLoading(false)
  }

  function launch(index, sample = false) {
    const { prompt, mode } = scenarios[index]
    send(prompt, mode, sample)
  }

  function resetChat() {
    setMessages([])
    setBlueprint(null)
    setPanel('dashboard')
  }

  async function runDemo(type) {
    setMenu(false)
    await simulate(type)
    setNotice(({ reset: 'ციკლონი აღდგენილია', jam: 'გაჭედვის სიმულაცია', overheat: 'გადახურების სიმულაცია' })[type])
  }

  const isCritical = critical.length > 0
  const split = view === 'split' && !expanded
  const chatOnly = mobile && split && mobileChat
  const expandLabel = expanded ? 'საწყის ხედზე დაბრუნება' : 'მთელ ეკრანზე გაშლა'
  return <div className="app flex flex-col">
    {isCritical && <AlertBanner devices={critical} alerts={data.recent_alerts} alarm={alarm}/>}
    <div className={['shell', collapsed && 'collapsed', menu && 'menu-open', expanded && 'expanded',
      split && 'split', split && mobileChat && 'mobile-chat'].filter(Boolean).join(' ')}>
      {menu && <button className="scrim" aria-label="მენიუს დახურვა" onClick={() => setMenu(false)}/>}
      <Sidebar collapsed={collapsed} toggle={() => setCollapsed(!collapsed)} critical={isCritical}
        close={() => setMenu(false)} view={view} navigate={navigate} launch={launch} loading={loading}
        simulate={runDemo} simulating={simulating} connection={connection}/>
      <div className="mobile-bar items-center gap-2">
        <button className="icon-button" aria-label="მენიუს გახსნა" onClick={() => setMenu(true)}><Menu size={20}/></button>
        <strong>TaktiQ</strong>
        <span className={'dot ' + (isCritical ? 'red' : 'green')}/>
        <div className="ml-auto flex items-center">
          {connection === 'offline' && <span className="offline">დემო მონაცემები</span>}
          {!isCritical && <SoundButton alarm={alarm}/>}
        </div>
      </div>
      <Chat {...{ messages, loading, send, launch, displayBlueprint, resetChat }}
        visible={split && (!mobile || mobileChat)} openDashboard={() => showPanel('dashboard')}/>
      <main className="workspace flex min-h-0 min-w-0 flex-col">
        <header className="pane-header">
          {split && <button aria-label="ჩატი" className="tab mobile-chat-tab" aria-pressed={mobileChat}
            onClick={() => setMobileChat(true)}><MessageSquare size={16}/>ჩატი</button>}
          {panels.map(({ id, title, icon: Icon }) => <button key={id}
            className={'tab ' + (panel === id ? 'current' : '')}
            aria-pressed={!chatOnly && panel === id} onClick={() => showPanel(id)}><Icon size={17}/>{title}</button>)}
          <div className="header-tools ml-auto flex items-center">
            {!isCritical && <span className="main-sound"><SoundButton alarm={alarm}/></span>}
            <button className="icon-button expand" aria-label={expandLabel} title={expandLabel}
              onClick={() => setExpanded(!expanded)}>
              {expanded ? <Minimize2 size={18}/> : <Maximize2 size={18}/>}
            </button>
          </div>
        </header>
        {!chatOnly && <div ref={panelScroll} className="panel-scroll min-h-0 flex-1 overflow-y-auto" key={panel}>
          {panel === 'dashboard'
            ? <Dashboard data={data} connection={connection}/>
            : <Studio blueprint={blueprint} loading={loading} sample={() => launch(0, true)}
                openChat={() => navigate('split')}/>}
        </div>}
      </main>
    </div>
    {notice && <div role="status" className="toast flex items-center gap-2"><Check size={16}/>{notice}</div>}
  </div>
}

export default App
