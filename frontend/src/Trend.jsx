import { useState } from 'react'
import { Activity, ChevronDown } from 'lucide-react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const series = [
  { key: 'vibration', label: 'ვიბრაცია', unit: 'g', color: '#ac8aff' },
  { key: 'sound_db', label: 'ხმაური', unit: 'დბ', color: '#5fafff' },
  { key: 'temperature', label: 'ტემპერატურა', unit: '°C', color: '#ff914b' },
]

function Reading({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return <div className="reading">
    <b>{label}</b>
    {series.filter(item => payload.some(p => p.dataKey === item.key)).map(item =>
      <div style={{ color: item.color }} key={item.key}>
        {item.label} · {payload[0].payload[item.key]} {item.unit}
      </div>)}
  </div>
}

export default function Trend({ readings }) {
  const [count, setCount] = useState(24)
  const [hidden, setHidden] = useState([])
  const rows = readings.slice(-count)
  function toggle(key) {
    if (hidden.includes(key)) setHidden(hidden.filter(item => item !== key))
    else setHidden(hidden.length === series.length - 1 ? [] : [...hidden, key])
  }
  const tick = { fill: '#929cad', fontSize: 10.5 }
  return <section className="surface trend">
    <div className="chart-head flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2"><Activity size={17}/>ციკლონი #1 · ტელემეტრია</h2>
      <label className="range relative">
        <select aria-label="გაზომვების რაოდენობა" value={count} onChange={event => setCount(Number(event.target.value))}>
          {[24, 12, 6].map(value => <option key={value} value={value}>ბოლო {value} გაზომვა</option>)}
        </select>
        <ChevronDown size={13}/>
      </label>
    </div>
    <div className="graph">
      {rows.length ? <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
        <ComposedChart data={rows} margin={{ top: 9, right: 2, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="vibration-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={series[0].color} stopOpacity={0.23}/>
              <stop offset="100%" stopColor={series[0].color} stopOpacity={0.01}/>
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#303844" strokeDasharray="3 4"/>
          <XAxis dataKey="timestamp" tickLine={false} axisLine={false} tick={tick}
            tickMargin={8} minTickGap={30} height={25}/>
          <YAxis yAxisId="levels" axisLine={false} tickLine={false} width={31} tick={tick}
            tickCount={6} domain={[0, 100]}/>
          <YAxis yAxisId="vibration" orientation="right" axisLine={false} tickLine={false}
            width={24} tick={{ ...tick, fill: '#af98da' }} tickCount={6} domain={[0, 10]}/>
          <Tooltip content={<Reading/>} cursor={{ stroke: '#737e90', strokeDasharray: '4 4' }}/>
          {series.map(({ key, color }) => {
            const isVibration = key === 'vibration'
            const Curve = isVibration ? Area : Line
            return <Curve key={key} dataKey={key} yAxisId={isVibration ? 'vibration' : 'levels'}
              type="monotone" stroke={color} strokeWidth={2.2} dot={false} activeDot={{ r: 3 }}
              fill={isVibration ? 'url(#vibration-fill)' : 'none'}
              isAnimationActive={false} hide={hidden.includes(key)}/>
          })}
        </ComposedChart>
      </ResponsiveContainer> : <p className="muted">გაზომვები ჯერ არ არის.</p>}
    </div>
    <div className="legend flex flex-wrap items-center justify-center">
      {series.map(({ key, label, unit, color }) => <button type="button" key={key}
        aria-pressed={!hidden.includes(key)} onClick={() => toggle(key)}>
        <span style={{ backgroundColor: color }}/>{label} ({unit})
      </button>)}
    </div>
  </section>
}
