import { lazy, Suspense, useState } from 'react'
import {
  Activity, AudioLines, Bell, ChevronLeft, ChevronRight, CircleAlert, Cpu,
  Gauge, Radio, Thermometer, TriangleAlert, Wallet, Waves,
} from 'lucide-react'
import { gel, localized } from './content'

const Trend = lazy(() => import('./Trend'))
const names = { normal: 'ნორმაშია', warning: 'გაფრთხილება', critical: 'კრიტიკული' }
const images = { 'cyclone-01': 'cyclone', 'reducer-02': 'reducer', 'packaging-03': 'packaging' }

function KPIs({ kpis }) {
  const cards = [
    [Radio, 'აქტიური სენსორები', kpis.active_devices, 'green'],
    [Gauge, 'ეფექტიანობა', kpis.uptime_percent + '%', 'blue'],
    [Bell, 'დღევანდელი განგაშები', kpis.alerts_today, 'orange'],
    [Wallet, 'სავარაუდო დანაკარგი', gel(kpis.estimated_loss_gel), 'violet'],
  ]
  return <div className="kpis grid grid-cols-2 gap-3">
    {cards.map(([Icon, title, value, color]) => <section key={title} className="surface kpi">
      <h3 className="flex items-center"><Icon size={17} className={color} />{title}</h3>
      <strong>{value}</strong>
    </section>)}
  </div>
}

function deviceName(name) {
  if (name === 'string') return 'დამატებითი სენსორი'
  return name.split(' (')[0]
}

function Status({ status }) {
  return <span className={'status ' + status}><span className="dot"/>{names[status]}</span>
}

function Device({ device }) {
  const art = images[device.id]
  return <article className={'surface device ' + device.status}>
    <h3 title={device.name_ka}>{deviceName(device.name_ka)}</h3>
    <Status status={device.status}/>
    <div className="device-details flex items-center">
      {art ? <div className={'machine ' + art} aria-hidden="true"/> : <Cpu className="machine"/>}
      <div className="measures">
        <span title="ვიბრაცია"><Waves className="violet"/>{device.vibration} g</span>
        <span title="ხმაური"><AudioLines className="blue"/>{device.sound_db} დბ</span>
        <span title="ტემპერატურა"><Thermometer className="orange"/>{device.temperature} °C</span>
      </div>
    </div>
  </article>
}

function Devices({ devices, connection }) {
  const [index, setIndex] = useState(0)
  const last = Math.max(0, devices.length - 3)
  const first = Math.min(last, index)
  const state = { live: 'პირდაპირი', offline: 'დემო მონაცემები', connecting: 'დაკავშირება…' }
  return <section className="equipment">
    <div className="section-title flex items-center">
      <h2>მოწყობილობები</h2>
      <span className={'connection ' + connection}><i className="dot"/>{state[connection]}</span>
      {last > 0 && <div className="ml-auto flex gap-1">
        <button className="icon-button" aria-label="წინა მოწყობილობა" disabled={first === 0}
          onClick={() => setIndex(first - 1)}><ChevronLeft size={16}/></button>
        <button className="icon-button" aria-label="შემდეგი მოწყობილობა" disabled={first === last}
          onClick={() => setIndex(first + 1)}><ChevronRight size={16}/></button>
      </div>}
    </div>
    <div className="device-grid grid grid-cols-3">
      {devices.slice(first, first + 3).map(device => <Device key={device.id} device={device}/>)}
    </div>
    {!devices.length && <p className="muted">მოწყობილობები ჯერ არ არის დაკავშირებული.</p>}
  </section>
}

function AlertFeed({ alerts }) {
  const [more, setMore] = useState(false)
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
        <span className="alert-text"><strong>{deviceName(item.device_name_ka)}</strong> — {detail}</span>
        <Status status={item.severity}/>
        <time>{item.timestamp}</time>
      </div>
    })}
    {!alerts.length && <p className="muted py-4">განგაშები არ დაფიქსირებულა.</p>}
  </section>
}

export default function Dashboard({ data, connection }) {
  return <div className="dashboard mx-auto flex flex-col">
    <KPIs kpis={data.kpis}/>
    <Devices devices={data.devices} connection={connection}/>
    <Suspense fallback={<div className="surface trend animate-pulse"/>}>
      <Trend readings={data.recent_telemetry}/>
    </Suspense>
    <AlertFeed alerts={data.recent_alerts}/>
  </div>
}
