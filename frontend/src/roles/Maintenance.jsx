import { CalendarClock, CalendarDays, Check, ClipboardList, Clock, Sparkles, Timer } from 'lucide-react'
import { advice, cycles, ganttDays, now, orders, today } from './data'
import { Panel, Stat, num } from './ui'

const span = 72
const stateNames = { done: 'შესრულდა', active: 'მიმდინარე', late: 'ვადაგადაცილებული', planned: 'დაგეგმილი' }

function Gantt() {
  return <>
    <div className="gantt">
      <div className="g-head">
        {ganttDays.map((day, i) => <div key={day} className={i === 1 ? 'today' : ''}>
          <b>{day}</b><span><span>00</span><span>06</span><span>12</span><span>18</span></span>
        </div>)}
      </div>
      {orders.map(order => <div className="g-row" key={order.title + order.start}>
        <div className="g-label"><b>{order.title}</b><small>{order.asset}</small></div>
        <div className="g-track">
          <div className={'g-bar ' + order.state} title={stateNames[order.state]}
            style={{ left: order.start / span * 100 + '%', width: (order.end - order.start) / span * 100 + '%' }}>
            {order.state === 'done' && <Check size={13}/>}{order.end - order.start >= 5 && stateNames[order.state]}
          </div>
        </div>
      </div>)}
      <div className="g-now" style={{ left: `calc(var(--label) + (100% - var(--label)) * ${now / span})` }}/>
    </div>
    <div className="g-legend">
      {Object.entries(stateNames).map(([state, name]) => <span key={state}><i className={'key ' + state}/>{name}</span>)}
      <span><i className="key now"/>ახლა, 14:30</span>
    </div>
  </>
}

export default function Maintenance() {
  const late = orders.filter(order => order.state === 'late').length
  return <div className="role-view maintenance">
    <div className="role-stats">
      <Stat label="დღის სამუშაოები" value={today.length} change={today.filter(item => item.state === 'done').length + ' შესრულდა'}/>
      <Stat label="ვადაგადაცილებული" value={late} change="კლინკერის მაცივარი" bad/>
      <Stat label="შეკეთების საშუალო დრო" value="2,4 სთ" change="−0,6 სთ ნოემბერთან" good/>
      <Stat label="გეგმიური სამუშაოს წილი" value="78%" change="+12 პ.პ. ნოემბერთან" good/>
    </div>
    <Panel className="full" title="სამუშაოების გრაფიკი" icon={CalendarDays} aside="12–14 დეკემბერი · 8 სამუშაო">
      <Gantt/>
    </Panel>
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
    <Panel className="full" title="მოვლა მუშაობის საათებით" icon={CalendarClock} aside="საათებს TaktiQ Power ითვლის, კალენდარს კი არა">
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
  </div>
}
