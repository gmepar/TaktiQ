import { BarChart3, Factory, MessagesSquare, SendHorizontal, Timer, Users } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { chat, oee, output, reasons, shiftStats, shifts } from './data'
import { Panel, Stat, StatusTag, chartColors } from './ui'

const parts = [
  ['ხელმისაწვდომობა', oee.availability, 'მუშაობის დრო გეგმიდან'],
  ['წარმადობა', oee.performance, 'სიჩქარე ნომინალიდან'],
  ['ხარისხი', oee.quality, 'ვარგისი პროდუქცია'],
]

function Output({ theme }) {
  const c = chartColors(theme)
  const low = Math.min(...output.map(row => row.t))
  return <div className="output-chart">
    <ResponsiveContainer>
      <BarChart data={output} margin={{ top: 20, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid stroke={c.grid} vertical={false}/>
        <XAxis dataKey="h" tick={{ fill: c.tick, fontSize: 11 }} tickLine={false} axisLine={{ stroke: c.line }}/>
        <YAxis domain={[0, 50]} ticks={[0, 10, 20, 30, 40, 50]} tick={{ fill: c.tick, fontSize: 11 }} tickLine={false} axisLine={false}/>
        <ReferenceLine y={42} stroke={c.ink} strokeDasharray="4 4"
          label={{ value: 'გეგმა 42 ტ/სთ', position: 'insideTopRight', fill: c.ink, fontSize: 11 }}/>
        <Tooltip cursor={{ fill: c.grid }} content={({ active, payload, label }) => active && payload?.length
          ? <div className="chart-tip"><b>{label}</b><div>{payload[0].value} ტ</div></div> : null}/>
        <Bar dataKey="t" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}
          label={{ position: 'top', fill: c.tick, fontSize: 11, formatter: value => value === low ? 'ციკლონის ჩაკეტვა' : '' }}>
          {output.map(row => <Cell key={row.h} fill={row.t === low ? c.bad : row.t < row.plan ? c.soft : c.ink}/>)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </div>
}

export default function Shift({ theme }) {
  const top = reasons[0].minutes
  return <div className="role-view shift">
    <Panel className="oee-card" title="OEE, დღეს" icon={Factory} aside="ცემენტის ხაზი">
      <p className="oee-num">{String(oee.value).replace('.', ',')}% <small>გუშინ 68,4%</small></p>
      <ul className="oee-parts">
        {parts.map(([name, value, hint]) => <li key={name}>
          <div className="rank-row"><span><b>{name}</b><small>{hint}</small></span><strong>{value}%</strong></div>
          <div className="bar"><i style={{ width: value + '%' }}/></div>
        </li>)}
      </ul>
    </Panel>
    <div className="shift-side">
      {shiftStats.map(stat => <Stat key={stat.label} {...stat}/>)}
    </div>
    <Panel className="full" title="გამოშვება საათების მიხედვით" icon={BarChart3} aside="ტონა საათში · A ცვლა და B-ს დასაწყისი">
      <Output theme={theme}/>
    </Panel>
    <Panel title="გაჩერების მიზეზები" icon={Timer} aside="დღეს, წუთი">
      <ul className="rank">
        {reasons.map(reason => <li key={reason.name}>
          <div className="rank-row">
            <span><b>{reason.name}</b>{reason.open && <small>ოპერატორმა უნდა მიუთითოს</small>}</span>
            <strong>{reason.minutes} წთ</strong>
          </div>
          <div className="bar"><i style={{ width: reason.minutes / top * 100 + '%' }}/></div>
        </li>)}
      </ul>
    </Panel>
    <Panel title="ცვლების შედარება" icon={Users} aside="ბოლო 24 საათი">
      <table className="shift-table">
        <thead><tr><th>ცვლა</th><th>გამოშვება</th><th>გაჩერება</th><th>OEE</th></tr></thead>
        <tbody>{shifts.map(shift => <tr key={shift.name} className={shift.current ? 'current' : ''}>
          <td><b>{shift.name}</b><small>{shift.time}</small></td>
          <td>{shift.tons} ტ</td><td>{shift.stops}</td><td>{shift.oee}%</td>
        </tr>)}</tbody>
      </table>
    </Panel>
    <Panel className="full" title="ქარხნის ჩატი" icon={MessagesSquare} aside="ოპერატორები, მექანიკოსები და TaktiQ ერთ ადგილას">
      <ul className="factory-chat">
        {chat.map(message => <li key={message.time} className={message.bot ? 'bot' : ''}>
          <span className="avatar">{message.bot ? 'T' : message.who.split(' ').pop()[0]}</span>
          <div>
            <div className="msg-head"><b>{message.who}</b>{message.role} · {message.time}
              {message.tag && <StatusTag status={message.tag}/>}</div>
            <p>{message.text}</p>
          </div>
        </li>)}
      </ul>
      <div className="chat-input"><span>შეტყობინება ცვლას</span><i><SendHorizontal size={15}/></i></div>
    </Panel>
  </div>
}
