import { lazy, Suspense, useRef, useState } from 'react'
import {
  Activity, AudioLines, Bell, Cable, ChevronLeft, ChevronRight, CircleAlert, Cpu, Factory,
  Fan, Gauge, HeartPulse, Mic, Radio, Thermometer, TriangleAlert, UsersRound, Wallet, Waves, Wind, Wrench,
} from 'lucide-react'
import { gel, localized } from './content'
import './roles/roles.css'

const Trend = lazy(() => import('./Trend'))
// Role views run on sample cement-plant data; the live view and the map pins use the real feed.
const roles = [
  { id: 'live', label: 'ცოცხალი ხედი', icon: Activity },
  { id: 'manager', label: 'ქარხნის მენეჯერი', icon: Factory, view: lazy(() => import('./roles/Manager')) },
  { id: 'reliability', label: 'საიმედოობის ინჟინერი', icon: HeartPulse, view: lazy(() => import('./roles/Reliability')) },
  { id: 'maintenance', label: 'მექანიკოსი', icon: Wrench, view: lazy(() => import('./roles/Maintenance')) },
  { id: 'shift', label: 'ცვლის უფროსი', icon: UsersRound, view: lazy(() => import('./roles/Shift')) },
]

function roleFromHash() {
  const id = location.hash.split('/')[1]
  return roles.some(role => role.id === id) ? id : 'live'
}

function RoleTabs({ role, open }) {
  const list = useRef(null)
  function move(event, index) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    const next = roles[(index + step + roles.length) % roles.length]
    open(next.id)
    list.current.querySelector('#tab-' + next.id).focus()
  }
  return <div className="role-tabs" role="tablist" aria-label="დეშბორდის ხედები" ref={list}>
    {roles.map((item, index) => <button key={item.id} id={'tab-' + item.id} role="tab"
      aria-selected={role === item.id} aria-controls="role-panel" tabIndex={role === item.id ? 0 : -1}
      onClick={() => open(item.id)} onKeyDown={event => move(event, index)}>
      <item.icon size={16}/>{item.label}
    </button>)}
  </div>
}
const names = { normal: 'ნორმაშია', warning: 'გაფრთხილება', critical: 'კრიტიკული' }
const images = { 'cyclone-01': 'cyclone', 'reducer-02': 'reducer', 'packaging-03': 'packaging' }
const renderImages = {
  'extruder-04': '/showcase/img/extruder-04.png',
  'compressor-05': '/showcase/img/compressor-05.png',
  'kiln-fan-06': '/showcase/img/kiln-fan-06.png',
}
const deviceIcons = { 'extruder-04': Cable, 'compressor-05': Wind, 'kiln-fan-06': Fan }

function KPIs({ kpis }) {
  const cards = [
    [Radio, 'აქტიური სენსორები', kpis.active_devices],
    [Gauge, 'ეფექტიანობა', kpis.uptime_percent + '%'],
    [Bell, 'დღევანდელი განგაშები', kpis.alerts_today],
    [Wallet, 'სავარაუდო დანაკარგი', gel(kpis.estimated_loss_gel)],
  ]
  return <div className="kpis grid grid-cols-2 gap-3">
    {cards.map(([Icon, title, value]) => <section key={title} className="surface kpi">
      <h3 className="flex items-center"><Icon size={16} />{title}</h3>
      <strong>{value}</strong>
    </section>)}
  </div>
}

export function deviceName(name) {
  if (name === 'string') return 'დამატებითი სენსორი'
  return name.split(' (')[0]
}

export function Status({ status }) {
  return <span className={'status ' + status}><span className="dot"/>{names[status]}</span>
}

// The device's picture: a drawing from the equipment sheet, a 3D render, or an icon badge
export function DevicePicture({ device }) {
  const art = images[device.id]
  const renderSrc = renderImages[device.id]
  const Icon = deviceIcons[device.id] || Cpu
  return art
    ? <div className={'machine ' + art} aria-hidden="true"/>
    : renderSrc
    ? <img className="machine machine-render" src={renderSrc} alt="" aria-hidden="true" loading="lazy"/>
    : <div className="machine-badge" aria-hidden="true"><Icon size={34}/></div>
}

// With onOpen the whole card is one click target (the title button stretches over it).
export function Device({ device, onOpen }) {
  const name = deviceName(device.name_ka)
  return <article className={'surface device ' + device.status + (onOpen ? ' openable' : '')}>
    <h3 title={device.name_ka}>{onOpen ? <button className="device-open" onClick={onOpen}>{name}</button> : name}</h3>
    <Status status={device.status}/>
    <div className="device-details flex items-center">
      <DevicePicture device={device}/>
      <div className="measures">
        <span title="ვიბრაცია"><Waves/>{device.vibration} g</span>
        <span title="ხმაური"><AudioLines/>{device.sound_db} დბ</span>
        <span title="ტემპერატურა"><Thermometer/>{device.temperature} °C</span>
      </div>
    </div>
  </article>
}

function Devices({ devices, connection }) {
  const PAGE_SIZE = 6
  const [page, setPage] = useState(0)
  const totalPages = Math.max(1, Math.ceil(devices.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages - 1)
  const first = currentPage * PAGE_SIZE
  const visible = devices.slice(first, first + PAGE_SIZE)
  const state = { live: 'პირდაპირი', offline: 'დემო მონაცემები', connecting: 'დაკავშირება…' }
  return <section className="equipment">
    <div className="section-title flex items-center">
      <h2>მოწყობილობები · {devices.length}</h2>
      <span className={'connection ' + connection}><i className="dot"/>{state[connection]}</span>
      {totalPages > 1 && <div className="ml-auto flex items-center gap-2">
        <span className="muted">{first + 1}–{first + visible.length} / {devices.length}</span>
        <button className="icon-button" aria-label="წინა გვერდი" disabled={currentPage === 0}
          onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16}/></button>
        <button className="icon-button" aria-label="შემდეგი გვერდი" disabled={currentPage >= totalPages - 1}
          onClick={() => setPage(currentPage + 1)}><ChevronRight size={16}/></button>
      </div>}
    </div>
    <div className="device-grid grid grid-cols-3">
      {visible.map(device => <Device key={device.id} device={device}/>)}
    </div>
    {!devices.length && <p className="muted">მოწყობილობები ჯერ არ არის დაკავშირებული</p>}
  </section>
}

// The same alert repeated back to back reads as one row with a count.
function grouped(alerts) {
  const rows = []
  for (const item of alerts) {
    const last = rows.at(-1)
    if (last && last.message_ka === item.message_ka && last.severity === item.severity) last.count += 1
    else rows.push({ ...item, count: 1 })
  }
  return rows
}

function AlertFeed({ alerts: all }) {
  const [more, setMore] = useState(false)
  const alerts = grouped(all)
  return <section className="surface alert-feed">
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-2"><Bell size={16}/>ბოლო განგაშები</h2>
      {alerts.length > 3 && <button className="text-link" onClick={() => setMore(!more)} aria-expanded={more}>
        {more ? 'ნაკლების ჩვენება' : 'ყველას ნახვა'} <ChevronRight size={14}/>
      </button>}
    </div>
    {(more ? alerts : alerts.slice(0, 3)).map(item => {
      const Icon = item.severity === 'critical' ? CircleAlert : TriangleAlert
      const message = localized(item.message_ka)
      const detail = message.includes(item.device_name_ka)
        ? message.split(item.device_name_ka).pop().replace(/^[“\s:—–-]+/, '') : message
      return <div className={'alert-row ' + item.severity} key={item.id} title={message}>
        <Icon size={16}/>
        <span className="alert-text"><strong>{deviceName(item.device_name_ka)}</strong> — {detail}
          {item.count > 1 && <span className="repeat"> · {item.count}-ჯერ</span>}</span>
        <Status status={item.severity}/>
        <time>{item.timestamp}</time>
      </div>
    })}
    {!alerts.length && <p className="muted py-4">განგაშები არ დაფიქსირებულა</p>}
  </section>
}

function Live({ data, connection, theme, openRole }) {
  return <div className="dashboard mx-auto flex flex-col">
    <div className="live-quickbar surface">
      <div className="live-quickbar-copy">
        <span className="live-quickbar-icon"><Mic size={16}/></span>
        <div>
          <strong>ცოცხალი აკუსტიკური დიაგნოსტიკა (ჰარდვეარის გარეშე)</strong>
          <span>შეამოწმეთ დანადგარი მიკროფონის FFT სპექტრით და მიიღეთ მყისიერი გაფრთხილება</span>
        </div>
      </div>
      <button type="button" className="primary live-quickbar-btn" onClick={() => openRole('reliability')}>
        <Mic size={15}/>აკუსტიკური სკანერის გახსნა<ChevronRight size={15}/>
      </button>
    </div>
    <KPIs kpis={data.kpis}/>
    <Devices devices={data.devices} connection={connection}/>
    <Suspense fallback={<div className="surface trend"/>}>
      <Trend readings={data.recent_telemetry} theme={theme}/>
    </Suspense>
    <AlertFeed alerts={data.recent_alerts}/>
  </div>
}

export default function Dashboard({ data, connection, theme, role: controlledRole, openRole, reportTelemetry, onNotify }) {
  const [localRole, setLocalRole] = useState(roleFromHash)
  const role = controlledRole ?? localRole
  function open(id) {
    if (typeof openRole === 'function') {
      openRole(id)
    } else {
      setLocalRole(id)
      history.replaceState(null, '', '#dashboard' + (id === 'live' ? '' : '/' + id))
    }
  }
  const View = (roles.find(item => item.id === role) ?? roles[0]).view
  return <>
    <RoleTabs role={role} open={open}/>
    <div id="role-panel" role="tabpanel" aria-labelledby={'tab-' + role}>
      {View
        ? <Suspense fallback={<div className="role-loading"/>}>
          <View devices={data.devices} theme={theme} openRole={open} reportTelemetry={reportTelemetry} onNotify={onNotify}/>
        </Suspense>
        : <Live data={data} connection={connection} theme={theme} openRole={open}/>}
    </div>
  </>
}
