import { Activity, AudioWaveform, CircleAlert, Clock, Cog, GitCommitHorizontal, HeartPulse, Radio, Thermometer, Waves } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import AcousticScanner from '../AcousticScanner'
import { bands, health, insights, lifecycle, spectrum } from './data'
import { Panel, StatusTag, chartColors, num } from './ui'

const zones = [
  { from: 75, to: 100, label: 'სტაბილური', fill: '#4cc38a' },
  { from: 50, to: 75, label: 'დაკვირვება', fill: '#3f8fd6' },
  { from: 25, to: 50, label: 'უარესდება', fill: '#e8a33d' },
  { from: 0, to: 25, label: 'საშიში', fill: '#e5484d' },
]

function Tip({ active, payload, unit, label, labelPrefix = '' }) {
  if (!active || !payload?.length) return null
  return <div className="chart-tip"><b>{labelPrefix}{label}</b><div>{payload[0].value} {unit}</div></div>
}

function HealthChart({ theme }) {
  const c = chartColors(theme)
  const days = health.filter(row => row.t === row.day).map(row => row.t)
  return <div className="health-chart">
    <ResponsiveContainer>
      <LineChart data={health} margin={{ top: 26, right: 28, bottom: 0, left: -12 }}>
        {zones.map(zone => <ReferenceArea key={zone.label} y1={zone.from} y2={zone.to} fill={zone.fill}
          fillOpacity={theme === 'light' ? .1 : .08} stroke="none"
          label={{ value: zone.label, position: 'insideLeft', fill: zone.fill, fontSize: 12, offset: 12 }}/>)}
        <CartesianGrid stroke={c.grid} vertical={false}/>
        <XAxis dataKey="t" ticks={days} tick={{ fill: c.tick, fontSize: 11 }} tickLine={false} axisLine={{ stroke: c.line }}/>
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" tick={{ fill: c.tick, fontSize: 11 }} tickLine={false} axisLine={false}/>
        {insights.map(item => <ReferenceLine key={item.day} x={item.day} stroke={c.ink} strokeDasharray="3 3"
          label={{ value: item.label, position: 'top', fill: c.ink, fontSize: 11 }}/>)}
        <Tooltip content={<Tip unit="% ჯანმრთელობა"/>} cursor={{ stroke: c.soft }}/>
        <Line dataKey="health" stroke={c.accent} strokeWidth={2.4} dot={false} isAnimationActive={false}/>
      </LineChart>
    </ResponsiveContainer>
  </div>
}

function Spectrum({ theme }) {
  const c = chartColors(theme)
  return <div className="spectrum-chart">
    <ResponsiveContainer>
      <AreaChart data={spectrum} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
        <ReferenceArea x1={2000} x2={3000} fill={c.bad} fillOpacity={.12} stroke="none"
          label={{ value: 'საკისარი, 9× ნორმაზე', position: 'insideTop', fill: c.bad, fontSize: 11 }}/>
        <CartesianGrid stroke={c.grid} vertical={false}/>
        <XAxis dataKey="f" type="number" domain={[0, 6000]} ticks={[0, 1000, 2000, 3000, 4000, 5000, 6000]}
          tickFormatter={value => value ? value / 1000 + ' კჰც' : '0'} tick={{ fill: c.tick, fontSize: 11 }} tickLine={false} axisLine={{ stroke: c.line }}/>
        <YAxis domain={[0, .035]} ticks={[0, .01, .02, .03]} tick={{ fill: c.tick, fontSize: 11 }} tickLine={false} axisLine={false}/>
        <Tooltip content={<Tip unit="g" labelPrefix="ჰც "/>} cursor={{ stroke: c.soft }}/>
        <Area dataKey="a" type="linear" stroke={c.ink} strokeWidth={1} fill={c.ink} fillOpacity={.16} isAnimationActive={false}/>
      </AreaChart>
    </ResponsiveContainer>
  </div>
}

export default function Reliability({ devices, theme, reportTelemetry, onNotify }) {
  return <div className="role-view reliability">
    <AcousticScanner theme={theme} devices={devices} reportTelemetry={reportTelemetry} onNotify={onNotify}/>
    <Panel title="დანადგარი" icon={Cog} aside="კრიტიკულობა 1, მაღალი">
      <div className="asset-body">
        <div className="asset-photo"><img className="machine machine-render" src="/showcase/img/kiln-fan-06.png" alt="ID ვენტილატორი"/></div>
        <div className="asset-info">
          <div className="card-tags"><StatusTag status="warning"/><span className="plain-tag">2 AI რჩევა</span></div>
          <p className="asset-name">ID ვენტილატორი · წინაგამათბობელი</p>
          <h3>საკისარი, ძრავის მხარე</h3>
          <div className="asset-reads">
            <span><Thermometer size={15}/>63 °C</span>
            <span><Waves size={15}/>3,1 g</span>
            <span><Clock size={15}/>{num(5678)} სთ</span>
          </div>
          <p className="asset-meta"><Radio size={14}/>TaktiQ Motor · TQ-M-0142, ბოლო მონაცემი 2 წთ წინ</p>
        </div>
      </div>
    </Panel>
    <Panel title="დაზიანების დეტალები" icon={CircleAlert} aside="AI დიაგნოზი, 7 დეკ">
      <p className="fail-title"><CircleAlert size={18}/>შიდა რგოლის ცვეთა, ადრეული ეტაპი <small>საკისარი</small></p>
      <dl className="fail-facts">
        <div><dt>ეტაპი</dt><dd className="warn">პოტენციური დაზიანება</dd></div>
        <div><dt>ჯანმრთელობა</dt><dd className="bad">46%, უარესდება</dd></div>
        <div><dt>ავარიამდე</dt><dd>18–25 დღე</dd></div>
      </dl>
      <p className="fail-note">ჯერ მხოლოდ სენსორი ხედავს. ხელით შეხებით და სმენით გამოჩნდება დაახლოებით 2 კვირაში.
        რჩევა: საკისრის შეცვლა <b>19 დეკემბრის</b> გეგმიურ გაჩერებაზე.</p>
    </Panel>
    <Panel className="full" title="ჯანმრთელობის ტრენდი" icon={HeartPulse} aside="ID ვენტილატორი · ბოლო 14 დღე">
      <HealthChart theme={theme}/>
    </Panel>
    <Panel title="სპექტრული ანალიზი" icon={AudioWaveform} aside="აჩქარება, g · სიხშირე, ჰც">
      <p className="fail-note lead">2–3 კჰც ზოლში საკისრის სიხშირის ამპლიტუდა <b>9-ჯერ მეტია</b> ნორმალურ მუშაობაზე.</p>
      <Spectrum theme={theme}/>
    </Panel>
    <Panel title="სიხშირის ზოლები" icon={Activity} aside="წითლად: რაც ახლა ჩანს">
      <table className="band-table">
        <thead><tr><th>დაზიანება</th><th>სიხშირე</th></tr></thead>
        <tbody>{bands.map(band => <tr key={band.name} className={band.hit ? 'hit' : ''}>
          <td>{band.name}</td><td>{band.range}</td>
        </tr>)}</tbody>
      </table>
    </Panel>
    <Panel className="full" title="დაზიანების ისტორია" icon={GitCommitHorizontal} aside="განგაშიდან შეკეთებამდე, ერთ ხაზზე">
      <ol className="life">
        {lifecycle.map(step => <li key={step.when} className={'kind-' + step.kind}>
          <i/>
          <time>{step.when}</time>
          <b>{step.title}</b>
          <small>{step.who}</small>
        </li>)}
      </ol>
    </Panel>
  </div>
}
