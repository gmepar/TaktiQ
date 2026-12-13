import { statuses } from './data'

export const num = value => Math.round(value).toLocaleString('en-US').replace(/,/g, ' ')

export function Panel({ title, icon: Icon, aside, className = '', children }) {
  return <section className={'surface role-panel ' + className}>
    {title && <header className="panel-head">
      <h2>{Icon && <Icon size={16}/>}{title}</h2>
      {aside && <span className="panel-aside">{aside}</span>}
    </header>}
    {children}
  </section>
}

export function Stat({ label, value, change, good, bad }) {
  return <section className="surface role-stat">
    <h3>{label}</h3>
    <strong>{value}</strong>
    {change && <span className={good ? 'good' : bad || good === false ? 'bad' : ''}>{change}</span>}
  </section>
}

export function StatusTag({ status }) {
  return <span className={'state-tag st-' + status}><i/>{statuses[status]}</span>
}

// recharts needs real colors, so the theme picks them here
export function chartColors(theme) {
  return theme === 'light'
    ? { ink: '#4b5565', soft: '#a7aebb', accent: '#ea6a1f', grid: '#1118271a', tick: '#6b7487', bad: '#dc2626', tooltip: '#ffffff', line: '#11182729' }
    : { ink: '#a3a9b8', soft: '#5d6577', accent: '#ff853e', grid: '#eef0f514', tick: '#7a8296', bad: '#e5484d', tooltip: '#0f131a', line: '#333b47' }
}
