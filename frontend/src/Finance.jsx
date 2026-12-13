import { PiggyBank, TrendingDown } from 'lucide-react'
import { losses, savings } from './roles/data'
import { Panel, num } from './roles/ui'
import './roles/roles.css'

// Financial overview: where downtime costs money and what TaktiQ prevented (sample plant data).
export default function Finance() {
  const top = losses[0].value
  return <div className="role-view finance">
    <Panel title="სად იკარგება ფული" icon={TrendingDown} aside="დეკემბერი">
      <ul className="rank">
        {losses.map(loss => <li key={loss.name}>
          <div className="rank-row">
            <span><b>{loss.name}</b><small>{loss.reason}</small></span>
            <strong>{num(loss.value)} ₾</strong>
          </div>
          <div className="bar"><i style={{ width: loss.value / top * 100 + '%' }}/></div>
        </li>)}
      </ul>
    </Panel>
    <Panel title="TaktiQ-მა აგაცილათ" icon={PiggyBank} aside="დეკემბერი">
      <ul className="saves">
        {savings.map(save => <li key={save.name}>
          <span><b>{save.name}</b><small>{save.what}</small></span>
          <span className="save-num"><strong>{num(save.value)} ₾</strong><small>{save.hours} სთ გაჩერება</small></span>
        </li>)}
      </ul>
      <p className="saves-total">სულ <strong>{num(savings.reduce((sum, save) => sum + save.value, 0))} ₾</strong>
        <span>{savings.reduce((sum, save) => sum + save.hours, 0)} საათი აცილებული გაჩერება</span></p>
    </Panel>
  </div>
}
