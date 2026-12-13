import { useId, useState } from 'react'
import { Activity, ChevronDown } from 'lucide-react'
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const palettes = {
  dark: { vibration: '#ff853e', sound_db: '#5d6577', temperature: '#a3a9b8', grid: '#eef0f514', tick: '#7a8296', axis: '#c98a5e', cursor: '#737e90', warning: '#e8a33d', critical: '#e5484d' },
  light: { vibration: '#ea6a1f', sound_db: '#a7aebb', temperature: '#4b5565', grid: '#1118271a', tick: '#6b7487', axis: '#b4531a', cursor: '#9aa3b2', warning: '#c98a12', critical: '#dc2626' },
}
const lines = [
  { key: 'vibration', label: 'ვიბრაცია', unit: 'g', width: 2.2 },
  { key: 'sound_db', label: 'ხმაური', unit: 'დბ', width: 1.6 },
  { key: 'temperature', label: 'ტემპერატურა', unit: '°C', width: 1.6 },
]

function Reading({ active, payload, label, series }) {
  if (!active || !payload?.length) return null
  return <div className="reading">
    <b>{label}</b>
    {series.filter(item => payload.some(p => p.dataKey === item.key)).map(item =>
      <div style={{ color: item.color }} key={item.key}>
        {item.label} · {payload[0].payload[item.key]} {item.unit}
      </div>)}
  </div>
}

// counts: the 'last N readings' choices; empty shows every reading with no picker. actions: extra header controls
// limits: { vibration: { warning, critical }, ... } drawn as dashed lines for the shown readings
export default function Trend({ readings, theme = 'dark', title = 'ციკლონი #1 · ტელემეტრია', counts = [24, 12, 6], actions, limits }) {
  const palette = palettes[theme] ?? palettes.dark
  const series = lines.map(line => ({ ...line, color: palette[line.key] }))
  const [count, setCount] = useState(counts[0])
  const [hidden, setHidden] = useState([])
  const fill = useId() // unique per chart: several can share a page
  const rows = count ? readings.slice(-count) : readings
  function toggle(key) {
    if (hidden.includes(key)) setHidden(hidden.filter(item => item !== key))
    else setHidden(hidden.length === series.length - 1 ? [] : [...hidden, key])
  }
  const tick = { fill: palette.tick, fontSize: 10.5, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }
  return <section className="surface trend">
    <div className="chart-head flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2"><Activity size={17}/>{title}</h2>
      {counts.length > 0 && <label className="range relative">
        <select aria-label="გაზომვების რაოდენობა" value={count} onChange={event => setCount(Number(event.target.value))}>
          {counts.map(value => <option key={value} value={value}>ბოლო {value} გაზომვა</option>)}
        </select>
        <ChevronDown size={13}/>
      </label>}
      {actions}
    </div>
    <div className="graph">
      {rows.length ? <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
        <ComposedChart data={rows} margin={{ top: 9, right: 2, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={series[0].color} stopOpacity={0.16}/>
              <stop offset="100%" stopColor={series[0].color} stopOpacity={0.01}/>
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={palette.grid}/>
          <XAxis dataKey="timestamp" tickLine={false} axisLine={false} tick={tick}
            tickMargin={8} minTickGap={30} height={25}/>
          <YAxis yAxisId="levels" axisLine={false} tickLine={false} width={31} tick={tick}
            tickCount={6} domain={[0, 100]}/>
          <YAxis yAxisId="vibration" orientation="right" axisLine={false} tickLine={false}
            width={24} tick={{ ...tick, fill: palette.axis }} tickCount={6} domain={[0, 10]}/>
          <Tooltip content={<Reading series={series}/>} cursor={{ stroke: palette.cursor, strokeDasharray: '4 4' }}/>
          {series.map(({ key, color, width }) => {
            const isVibration = key === 'vibration'
            const Curve = isVibration ? Area : Line
            return <Curve key={key} dataKey={key} yAxisId={isVibration ? 'vibration' : 'levels'}
              type="monotone" stroke={color} strokeWidth={width} dot={false} activeDot={{ r: 3 }}
              fill={isVibration ? `url(#${CSS.escape(fill)})` : 'none'}
              isAnimationActive={false} hide={hidden.includes(key)}/>
          })}
          {limits && series.filter(({ key }) => !hidden.includes(key)).flatMap(({ key, label, unit }) =>
            ['warning', 'critical'].filter(level => limits[key]?.[level] != null).map(level =>
              <ReferenceLine key={key + level} y={limits[key][level]} ifOverflow="extendDomain"
                yAxisId={key === 'vibration' ? 'vibration' : 'levels'}
                stroke={palette[level]} strokeDasharray="5 4" strokeWidth={1.2}
                label={{ value: `${label} ${limits[key][level]} ${unit}`, fill: palette[level], fontSize: 10,
                  position: key === 'vibration' ? 'insideTopLeft' : 'insideTopRight' }}/>))}
        </ComposedChart>
      </ResponsiveContainer> : <p className="muted">გაზომვები ჯერ არ არის</p>}
    </div>
    <div className="legend flex flex-wrap items-center justify-center">
      {series.map(({ key, label, unit, color }) => <button type="button" key={key}
        aria-pressed={!hidden.includes(key)} onClick={() => toggle(key)}>
        <span style={{ backgroundColor: color }}/>{label} ({unit})
      </button>)}
      {limits && ['warning', 'critical'].map(level => <span key={level} className="limit-key">
        <i style={{ borderColor: palette[level] }}/>{level === 'critical' ? 'კრიტიკული ლიმიტი' : 'გაფრთხილების ლიმიტი'}
      </span>)}
    </div>
  </section>
}
