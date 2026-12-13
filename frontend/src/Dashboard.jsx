import { lazy, Suspense, useState } from 'react'
import {
  AudioLines, Bell, Boxes, Cable, ChevronLeft, ChevronRight, CircleAlert, Cpu,
  Fan, Gauge, Map as MapIcon, Radio, Thermometer, TriangleAlert, Waves, Wind, Wrench,
} from 'lucide-react'
import { localized } from './content'
import './roles/roles.css'

const Trend = lazy(() => import('./Trend'))
const PlantMap = lazy(() => import('./PlantMap'))
// Role views run on sample cement-plant data; the live view and the map pins use the real feed.
// The sidebar lists them in their own group, strategic to hands-on; the live view is the monitoring page.
export const roles = [
  { id: 'engineer', label: 'ინჟინერი', icon: Wrench, view: lazy(() => import('./roles/Engineer')) },
]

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
// children (e.g. a chart) sit at the bottom of the card, above that click target.
export function Device({ device, onOpen, children }) {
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
    {children}
  </article>
}

function Devices({ devices, connection, theme, openDevice }) {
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
    <div className="device-grid wide grid">
      {visible.map(device => <Device key={device.id} device={device} onOpen={() => openDevice(device.id)}>
        <Suspense fallback={<div className="trend"><div className="graph"/></div>}>
          <Trend readings={device.recent_telemetry ?? []} theme={theme} title="ტელემეტრია" counts={[]}/>
        </Suspense>
      </Device>)}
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
  const alerts = grouped(all)
  return <section className="surface alert-feed">
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-2"><Bell size={16}/>ბოლო განგაშები</h2>
    </div>
    {alerts.map(item => {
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

const tabs = [
  { id: 'devices', label: 'მოწყობილობები', icon: Boxes },
  { id: 'map', label: 'ქარხნის რუკა', icon: MapIcon },
  { id: 'alerts', label: 'ბოლო განგაშები', icon: Bell },
]

// Monitoring: the KPIs on top, then one tab at a time (devices, map, alerts).
function Live({ data, connection, theme, openDevice, openRole }) {
  const [tab, setTab] = useState(tabs[0].id)
  return <div className="dashboard mx-auto flex flex-col">
    <KPIs kpis={data.kpis}/>
    <div className="monitor-tabs flex" role="tablist" aria-label="მონიტორინგის ხედები">
      {tabs.map(({ id, label, icon: Icon }) => <button key={id} id={'tab-' + id} className="tab" role="tab"
        aria-selected={tab === id} aria-controls="monitor-panel" onClick={() => setTab(id)}>
        <Icon size={16}/>{label}
      </button>)}
    </div>
    <div id="monitor-panel" role="tabpanel" aria-labelledby={'tab-' + tab}>
      {tab === 'map'
        ? <Suspense fallback={<div className="surface role-panel map-panel"/>}>
          <PlantMap devices={data.devices} openRole={openRole}/>
        </Suspense>
        : tab === 'devices'
        ? <Devices devices={data.devices} connection={connection} theme={theme} openDevice={openDevice}/>
        : <AlertFeed alerts={data.recent_alerts}/>}
    </div>
  </div>
}

export default function Dashboard({ data, connection, theme, role, openRole, openDevice, onNotify }) {
  const View = roles.find(item => item.id === role)?.view
  return View
    ? <Suspense fallback={<div className="role-loading"/>}>
      <View theme={theme} onNotify={onNotify}/>
    </Suspense>
    : <Live data={data} connection={connection} theme={theme} openDevice={openDevice} openRole={openRole}/>
}
