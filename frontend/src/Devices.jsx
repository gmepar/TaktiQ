import { useState } from 'react'
import { ArrowLeft, CalendarDays, CircleAlert, ScrollText, TriangleAlert } from 'lucide-react'
import { useDeviceLog } from './api'
import { localized } from './content'
import { Device, Status, deviceName } from './Dashboard'
import './devices.css'

const PAGE = 100
const dayFormat = new Intl.DateTimeFormat('ka-GE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const dayLabel = day => dayFormat.format(new Date(day + 'T00:00:00Z'))
const state = { live: 'პირდაპირი', offline: 'დემო მონაცემები', connecting: 'დაკავშირება…' }

function DeviceList({ devices, connection, open }) {
  return <div className="devices-page">
    <div className="section-title flex items-center">
      <h2>ყველა მოწყობილობა · {devices.length}</h2>
      <span className={'connection ' + connection}><i className="dot"/>{state[connection]}</span>
    </div>
    <div className="device-grid grid grid-cols-3">
      {devices.map(device => <Device key={device.id} device={device} onOpen={() => open(device.id)}/>)}
    </div>
    {!devices.length && <p className="muted">მოწყობილობები ჯერ არ არის დაკავშირებული</p>}
  </div>
}

function DeviceLog({ device, back }) {
  // null = the latest day; it reloads whenever the device reports, so new readings appear
  const [date, setDate] = useState(null)
  const [shown, setShown] = useState(PAGE)
  const { log, offline } = useDeviceLog(device, date, date ? '' : device.last_seen)
  const entries = log?.entries ?? []
  const count = severity => entries.filter(entry => entry.severity === severity).length

  function pick(day) {
    setDate(day === log.days[0] ? null : day)
    setShown(PAGE)
  }

  return <div className="devices-page">
    <button className="back-link" onClick={back}><ArrowLeft size={16}/>ყველა მოწყობილობა</button>
    <div className="log-title flex items-center">
      <h2 title={device.name_ka}>{deviceName(device.name_ka)}</h2>
      <Status status={device.status}/>
      {offline && <span className="connection offline"><i className="dot"/>დემო მონაცემები</span>}
    </div>

    <section aria-label="თარიღის არჩევა" className="day-chips">
      <CalendarDays size={16}/>
      {(log?.days ?? []).map(day => <button key={day} aria-pressed={day === log.date} onClick={() => pick(day)}>
        {dayLabel(day)}
      </button>)}
    </section>

    {log ? <>
      <div className="log-summary">
        <span><b>{entries.length}</b> ჩანაწერი</span>
        <span className="warning"><i className="dot"/><b>{count('warning')}</b> გაფრთხილება</span>
        <span className="critical"><i className="dot"/><b>{count('critical')}</b> კრიტიკული</span>
      </div>

      {log.downtime.map(event => <div key={event.started_at} className="surface downtime">
        <TriangleAlert size={16}/>
        <span><b>გაჩერება {event.started_at.slice(11, 16)}–{event.ended_at.slice(11, 16)}</b> · {event.reason_ka}</span>
      </div>)}

      <section className="surface log-card">
        <h3 className="flex items-center gap-2"><ScrollText size={16}/>ჟურნალი · {dayLabel(log.date)}</h3>
        {entries.length ? <div className="log-scroll">
          <table className="log-table">
            <thead><tr>
              <th>დრო</th><th>ვიბრაცია</th><th>ხმაური</th><th>ტემპერატურა</th><th>სტატუსი</th><th>შენიშვნა</th>
            </tr></thead>
            <tbody>
              {entries.slice(0, shown).map((entry, index) => <tr key={entry.time + index} className={entry.severity}>
                <td><time>{entry.time}</time></td>
                <td>{entry.vibration} g</td>
                <td>{entry.sound_db} დბ</td>
                <td>{entry.temperature} °C</td>
                <td><Status status={entry.severity}/></td>
                <td className="note">
                  {entry.message_ka && <><CircleAlert size={14}/>{localized(entry.message_ka).split(' — ').pop()}</>}
                </td>
              </tr>)}
            </tbody>
          </table>
        </div> : <p className="muted empty">ამ დღეს ჩანაწერები არ არის</p>}
        {entries.length > shown && <button className="text-link more" onClick={() => setShown(shown + PAGE)}>
          მეტის ჩვენება ({entries.length - shown})
        </button>}
      </section>
    </> : <div className="surface log-card log-loading"/>}
  </div>
}

export default function Devices({ devices, connection, selected, open }) {
  const device = devices.find(item => item.id === selected)
  if (selected && !device) return <div className="devices-page">
    <button className="back-link" onClick={() => open(null)}><ArrowLeft size={16}/>ყველა მოწყობილობა</button>
    <p className="muted">მოწყობილობა „{selected}“ ვერ მოიძებნა</p>
  </div>
  return device
    ? <DeviceLog key={device.id} device={device} back={() => open(null)}/>
    : <DeviceList devices={devices} connection={connection} open={open}/>
}
