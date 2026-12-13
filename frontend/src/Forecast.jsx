import { CalendarClock, PackageCheck } from 'lucide-react'
import { DevicePicture, deviceName } from './Dashboard'
import { forecast } from './roles/data'
import { Panel } from './roles/ui'
import './roles/roles.css'

// "6 საათში" up to two days ahead, then "3 დღეში"
const when = hours => hours < 48 ? `${hours} საათში` : `${Math.round(hours / 24)} დღეში`
// within a day: red, within three days: amber, later: green
const urgency = hours => hours <= 24 ? 'alarm' : hours <= 72 ? 'warning' : 'running'

// Forecast: when each device needs maintenance next, and what to order for it (sample plant data).
export default function Forecast({ devices }) {
  const byId = Object.fromEntries(devices.map(device => [device.id, device]))
  const names = Object.fromEntries(devices.map(device => [device.id, deviceName(device.name_ka)]))
  const upcoming = forecast.filter(item => byId[item.id]).sort((a, b) => a.hours - b.hours)
  const parts = upcoming.flatMap(item => item.parts.map(part => ({ ...part, device: names[item.id], hours: item.hours })))
  return <div className="role-view forecast">
    <Panel title="მომავალი მოვლა" icon={CalendarClock} aside="უახლოესი პირველია">
      <ul className="forecast-list">
        {upcoming.map(item => <li key={item.id}>
          <span className="forecast-item">
            <span className="forecast-thumb"><DevicePicture device={byId[item.id]}/></span>
            <span><b>{names[item.id]}</b><small>{item.task}</small></span>
          </span>
          <span className={'state-tag st-' + urgency(item.hours)}><i/>{when(item.hours)}</span>
        </li>)}
      </ul>
    </Panel>
    <Panel title="შესაკვეთი ნაწილები" icon={PackageCheck} aside="მოვლამდე უნდა იყოს მზად">
      <ul className="forecast-list">
        {parts.map(part => <li key={part.device + part.name}>
          <span><b>{part.name}</b><small>{part.device} · საჭიროა {when(part.hours)}</small></span>
          <strong className="qty">{part.qty}</strong>
        </li>)}
      </ul>
    </Panel>
  </div>
}
