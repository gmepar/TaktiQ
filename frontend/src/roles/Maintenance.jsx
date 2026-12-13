import { CalendarClock, Check, ClipboardList, Clock, Sparkles, Timer } from 'lucide-react'
import { advice, cycles, today } from './data'
import { Panel, num } from './ui'

// Engineer page, second part: today's work, repair advice and service cycles (renders into the page's grid)
export default function Maintenance() {
  return <>
    <Panel title="დღეს, 13 დეკემბერი" icon={ClipboardList} aside="გ. ბერიძე">
      <ul className="today-list">
        {today.map(item => <li key={item.time} className={item.state}>
          <b>{item.title}</b>
          <small>{item.asset}</small>
          <time className="when">{item.state === 'done' ? <Check size={13}/> : <Clock size={13}/>}{item.time}</time>
        </li>)}
      </ul>
    </Panel>
    <Panel title="AI-ის რჩევა შეკეთებაზე" icon={Sparkles} aside={advice.asset}>
      <p className="advice-finding">{advice.finding}</p>
      <ol className="advice-steps">{advice.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p className="advice-foot"><Timer size={14}/>სავარაუდო დრო 45 წთ · საჭიროა 1 მექანიკოსი</p>
    </Panel>
    <Panel className="full" title="მოვლა მუშაობის საათებით" icon={CalendarClock} aside="რეალური მუშაობის საათები და პროგნოზული ციკლი">
      <table className="cycles">
        <thead><tr><th>დანადგარი</th><th>ციკლი</th><th>ნამუშევარი</th><th>შემდეგი</th></tr></thead>
        <tbody>{cycles.map(cycle => <tr key={cycle.asset} className={cycle.used / cycle.every > .9 ? 'soon' : ''}>
          <td><b>{cycle.asset}</b><small>{cycle.task}</small></td>
          <td>ყოველ {num(cycle.every)} სთ</td>
          <td><div className="bar"><i style={{ width: cycle.used / cycle.every * 100 + '%' }}/></div>
            <small>{num(cycle.used)} / {num(cycle.every)} სთ</small></td>
          <td>{cycle.next}</td>
        </tr>)}</tbody>
      </table>
    </Panel>
  </>
}
