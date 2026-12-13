import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Calculator, CalendarClock, CalendarDays, Check, CheckCircle2, ClipboardList,
  Clock, Lock, RefreshCw, ShieldAlert, ShieldCheck, Sparkles, Timer, Unlock,
} from 'lucide-react'
import { simulateDecisions } from '../api'
import { gel } from '../content'
import { demoSimulateDecisions } from '../demo'
import { advice, cycles, ganttDays, now, orders, today } from './data'
import { Panel, Stat, num } from './ui'

const span = 72
const stateNames = {
  done: 'შესრულდა',
  active: 'მიმდინარე',
  late: 'ვადაგადაცილებული',
  planned: 'დაგეგმილი',
  shifted: 'გადატანილი სერვისი',
  emergency: 'ავარიული გაჩერება',
}

const DEVICES = [
  { id: 'cyclone-01', label: 'ციკლონი #1' },
  { id: 'reducer-02', label: 'რედუქტორი #2' },
  { id: 'packaging-03', label: 'შესაფუთი ხაზი #3' },
  { id: 'extruder-04', label: 'კაბელის ექსტრუდერი #4' },
  { id: 'compressor-05', label: 'ჰაერის კომპრესორი #5' },
  { id: 'kiln-fan-06', label: 'ღუმელის ვენტილატორი #6' },
]

const ISSUES = [
  { id: 'jam', label: 'გაჭედვა' },
  { id: 'overheat', label: 'გადახურება' },
  { id: 'bearing_wear', label: 'საკისრის ცვეთა' },
]

const SHIFT_HOURS = [2, 4, 6, 8]

const RISK_LABELS = {
  low: 'დაბალი რისკი',
  medium: 'საშუალო რისკი',
  high: 'მაღალი რისკი',
}

function Gantt({ blocks, scenarioTitle, approved }) {
  const rows = blocks?.length
    ? blocks.map(block => {
      const [main, ...rest] = block.label_ka.split(' · ')
      const clampedStart = Math.max(0, Math.min(span - 1, block.start))
      const clampedDur = Math.max(1, Math.min(span - clampedStart, block.duration))
      return {
        key: block.id,
        title: rest.length ? rest.join(' · ') : main,
        asset: rest.length ? main : (block.shifted ? 'განახლებული გეგმა' : 'ძირითადი გრაფიკი'),
        start: clampedStart,
        end: clampedStart + clampedDur,
        state: block.status,
        shifted: block.shifted,
      }
    })
    : orders.map(order => ({
      key: order.title + order.start,
      title: order.title,
      asset: order.asset,
      start: order.start,
      end: order.end,
      state: order.state,
      shifted: false,
    }))

  return <>
    {scenarioTitle && <div className={'gantt-scenario-bar' + (approved ? ' approved' : '')}>
      <span>{approved ? <Lock size={14}/> : <Sparkles size={14}/>}
        {approved ? 'დამტკიცებული გრაფიკი: ' : 'სიმულაციის წინასწარი ნახვა: '}
        <b>{scenarioTitle}</b>
      </span>
      <small>გამოკვეთილი ბლოკები ასახავს არჩეული სცენარის ცვლილებას</small>
    </div>}
    <div className="gantt">
      <div className="g-head">
        {ganttDays.map((day, i) => <div key={day} className={i === 1 ? 'today' : ''}>
          <b>{day}</b><span><span>00</span><span>06</span><span>12</span><span>18</span></span>
        </div>)}
      </div>
      {rows.map(order => <div className={'g-row' + (order.shifted ? ' is-shifted' : '')} key={order.key}>
        <div className="g-label">
          <b title={order.title}>{order.title}</b>
          <small>{order.asset}</small>
        </div>
        <div className="g-track">
          <div
            className={'g-bar ' + order.state + (order.shifted ? ' shifted-highlight' : '')}
            title={`${order.title} — ${stateNames[order.state] ?? order.state}`}
            style={{
              left: (order.start / span) * 100 + '%',
              width: ((order.end - order.start) / span) * 100 + '%',
            }}
          >
            {order.state === 'done' && <Check size={13}/>}
            {order.end - order.start >= 4.5 && (stateNames[order.state] ?? order.state)}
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

// Engineer page, second part: repair decisions and the work schedule (renders into the page's grid)
export default function Maintenance({ onNotify }) {
  const [deviceId, setDeviceId] = useState('cyclone-01')
  const [issueType, setIssueType] = useState('jam')
  const [shiftHours, setShiftHours] = useState(4)
  const [busy, setBusy] = useState(false)
  const [simulation, setSimulation] = useState(() =>
    demoSimulateDecisions({ device_id: 'cyclone-01', issue_type: 'jam', shift_hours_left: 4 }),
  )
  const [offlineSim, setOfflineSim] = useState(false)
  const [selectedId, setSelectedId] = useState('smart_throttle')
  const [approvedPlan, setApprovedPlan] = useState(null)
  const [updatedAt, setUpdatedAt] = useState('')
  const reqIdRef = useRef(0)

  const runSimulation = useCallback(async (dev, issue, hours, announce = false) => {
    const reqId = ++reqIdRef.current
    setBusy(true)
    setApprovedPlan(null)
    // Apply instant deterministic preview first so cards & Gantt update immediately even offline.
    const instant = demoSimulateDecisions({ device_id: dev, issue_type: issue, shift_hours_left: hours })
    setSimulation(instant)
    const { result, offline } = await simulateDecisions({
      device_id: dev,
      issue_type: issue,
      shift_hours_left: hours,
    })
    if (reqId !== reqIdRef.current) return
    setSimulation(result)
    setOfflineSim(offline)
    setSelectedId(previous =>
      result.scenarios.some(item => item.id === previous) ? previous : 'smart_throttle',
    )
    const stamp = new Date().toLocaleTimeString('ka-GE', { hour12: false })
    setUpdatedAt(stamp)
    setBusy(false)
    if (announce && typeof onNotify === 'function') {
      const short = result.device_name_ka.split(' (')[0]
      onNotify(`სცენარები გადაითვალა: ${short} (${gel(result.hourly_loss_gel)}/სთ)`)
    }
  }, [onNotify])

  useEffect(() => {
    runSimulation('cyclone-01', 'jam', 4, false)
  }, [runSimulation])

  const selectedScenario = simulation.scenarios.find(item => item.id === selectedId) ?? simulation.scenarios[0]
  const isLocked = Boolean(approvedPlan)

  function handleRecalculate() {
    runSimulation(deviceId, issueType, shiftHours, true)
  }

  function handleSelectScenario(id) {
    if (isLocked) return
    setSelectedId(id)
  }

  function handleApprove() {
    if (!selectedScenario) return
    const locked = {
      scenario: selectedScenario,
      deviceName: simulation.device_name_ka.split(' (')[0],
      approvedAt: new Date().toLocaleTimeString('ka-GE', { hour: '2-digit', minute: '2-digit', hour12: false }),
    }
    setApprovedPlan(locked)
    if (typeof onNotify === 'function') {
      onNotify(`გეგმა დამტკიცებულია: ${selectedScenario.title_ka}`)
    }
  }

  const late = orders.filter(order => order.state === 'late').length

  return <>
    <Panel
      className="full decision-panel"
      title="გადაწყვეტილების სიმულატორი (What-If)"
      icon={Calculator}
      aside={`ტარიფი: ${gel(simulation.hourly_loss_gel)}/სთ${offlineSim ? ' · დემო გათვლა' : ' · SQLite ტარიფით'}${updatedAt ? ` · განახლდა ${updatedAt}` : ''}`}
    >
      <div className="decision-controls">
        <label className="decision-field">
          <span>დანადგარი</span>
          <select
            value={deviceId}
            disabled={isLocked}
            onChange={event => {
              const next = event.target.value
              setDeviceId(next)
              runSimulation(next, issueType, shiftHours)
            }}
          >
            {DEVICES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="decision-field">
          <span>პრობლემის ტიპი</span>
          <select
            value={issueType}
            disabled={isLocked}
            onChange={event => {
              const next = event.target.value
              setIssueType(next)
              runSimulation(deviceId, next, shiftHours)
            }}
          >
            {ISSUES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="decision-field">
          <span>ცვლის დარჩენილი დრო</span>
          <select
            value={shiftHours}
            disabled={isLocked}
            onChange={event => {
              const next = Number(event.target.value)
              setShiftHours(next)
              runSimulation(deviceId, issueType, next)
            }}
          >
            {SHIFT_HOURS.map(hours => <option key={hours} value={hours}>{hours} საათი</option>)}
          </select>
        </label>
        <button
          type="button"
          className="secondary decision-recalc"
          onClick={handleRecalculate}
          disabled={busy}
        >
          <RefreshCw size={15} className={busy ? 'animate-spin' : ''}/>
          სცენარების გადათვლა
        </button>
      </div>

      <div className="decision-grid" role="radiogroup" aria-label="სიმულაციის სცენარები">
        {simulation.scenarios.map(scenario => {
          const active = scenario.id === selectedScenario.id
          const riskClass = scenario.risk_level === 'high' ? 'st-alarm' : scenario.risk_level === 'medium' ? 'st-warning' : 'st-running'
          return <button
            key={scenario.id}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={isLocked && !active}
            onClick={() => handleSelectScenario(scenario.id)}
            className={[
              'decision-card',
              active && 'selected',
              scenario.recommended && 'recommended',
              scenario.id === 'ignore_risk' && 'danger',
            ].filter(Boolean).join(' ')}
          >
            <div className="decision-card-top">
              <span className="sim-tag">სიმულაციის გათვლა</span>
              {scenario.recommended && <span className="rec-pill"><Sparkles size={12}/>რეკომენდებული</span>}
            </div>
            <h3>{scenario.title_ka}</h3>
            <div className="decision-figures">
              <div>
                <small>სავარაუდო ზარალი</small>
                <strong className={scenario.id === 'ignore_risk' ? 'bad' : ''}>{gel(scenario.estimated_loss_gel)}</strong>
              </div>
              <div>
                <small>დაზოგილი ზარალი</small>
                <strong className={scenario.savings_vs_ignore_gel > 0 ? 'good' : 'muted-num'}>
                  {scenario.savings_vs_ignore_gel > 0 ? '+' + gel(scenario.savings_vs_ignore_gel) : '0 ₾'}
                </strong>
              </div>
            </div>
            <div className="decision-badges">
              <span className={'state-tag ' + riskClass}><i/>{RISK_LABELS[scenario.risk_level]}</span>
              <span className={'deadline-badge ' + (scenario.deadlines_protected ? 'ok' : 'warn')}>
                {scenario.deadlines_protected ? <ShieldCheck size={13}/> : <ShieldAlert size={13}/>}
                {scenario.deadlines_protected ? 'ვადები დაცულია' : scenario.deadline_label_ka}
              </span>
            </div>
            <p className="decision-summary">{scenario.summary_ka}</p>
          </button>
        })}
      </div>

      <div className="decision-footer">
        {approvedPlan ? <div className="decision-confirmed" role="status">
          <CheckCircle2 size={18}/>
          <div>
            <strong>გეგმა დამტკიცებულია ({approvedPlan.approvedAt}) — {approvedPlan.deviceName}</strong>
            <span>{approvedPlan.scenario.title_ka} · სავარაუდო ზარალი {gel(approvedPlan.scenario.estimated_loss_gel)} · 72-საათიანი გრაფიკი ჩაკეტილია</span>
          </div>
          <button type="button" className="secondary" onClick={() => setApprovedPlan(null)}>
            <Unlock size={14}/>შეცვლა
          </button>
        </div> : <>
          <p className="decision-hint">
            აირჩიეთ სცენარი ქვემოთ მოცემულ 72-საათიან გრაფიკზე ცვლილების სანახავად და დაამტკიცეთ ოპერატორის მიერ.
          </p>
          <button type="button" className="primary decision-approve" onClick={handleApprove}>
            <CheckCircle2 size={16}/>
            არჩეული გეგმის დამტკიცება
          </button>
        </>}
      </div>
    </Panel>

    <div className="role-stats">
      <Stat label="დღის სამუშაოები" value={today.length} change={today.filter(item => item.state === 'done').length + ' შესრულდა'}/>
      <Stat label="ვადაგადაცილებული" value={late} change="კლინკერის მაცივარი" bad/>
      <Stat label="შეკეთების საშუალო დრო" value="2,4 სთ" change="−0,6 სთ ნოემბერთან" good/>
      <Stat label="გეგმიური სამუშაოს წილი" value="78%" change="+12 პ.პ. ნოემბერთან" good/>
    </div>

    <Panel className="full" title="სამუშაოების გრაფიკი (72 სთ)" icon={CalendarDays} aside="12–14 დეკემბერი · ინტერაქტიული What-If Gantt">
      <Gantt
        blocks={selectedScenario?.gantt_blocks}
        scenarioTitle={selectedScenario?.title_ka}
        approved={isLocked}
      />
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
