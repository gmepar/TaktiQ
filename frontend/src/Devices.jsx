import { lazy, Suspense, useRef, useState } from 'react'
import { ArrowLeft, AudioLines, Plus, X, CalendarDays, CircleAlert, Clock, Fingerprint, ScrollText, Siren, SlidersHorizontal, Thermometer, TriangleAlert, Wallet, Waves } from 'lucide-react'
import { saveDeviceLimits, useDeviceHistory, useDeviceLog } from './api'
import { gel, localized } from './content'
import { Device, DevicePicture, Status, deviceName } from './Dashboard'
import './devices.css'

const Trend = lazy(() => import('./Trend'))

const PAGE = 100
const dayFormat = new Intl.DateTimeFormat('ka-GE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const dayLabel = day => dayFormat.format(new Date(day + 'T00:00:00Z'))
const state = { live: 'პირდაპირი', offline: 'დემო მონაცემები', connecting: 'დაკავშირება…' }
const periods = [
  { id: 'day', label: 'არჩეული დღე' },
  { id: 7, label: '7 დღე' },
  { id: 30, label: '30 დღე' },
  { id: 'all', label: 'ყველა' },
  { id: 'custom', label: 'პერიოდი' },
]
const shiftDay = (day, offset) => new Date(Date.parse(day + 'T00:00:00Z') + offset * 86400000).toISOString().slice(0, 10)
// '2026-12-07T14' → '07.12 14:00', '2026-12-07' → '07.12'
const pointLabel = time => time.slice(8, 10) + '.' + time.slice(5, 7) + (time.length > 10 ? ' ' + time.slice(11, 13) + ':00' : '')

// There is no manual registration: a device appears once its sensor sends the first reading.
function AddDevice() {
  const dialog = useRef(null)
  return <>
    <button type="button" className="add-device" onClick={() => dialog.current.showModal()}>
      <Plus size={22}/>ახალი მოწყობილობა
    </button>
    <dialog ref={dialog} className="add-device-dialog" aria-labelledby="add-device-title"
      onClick={event => event.target === dialog.current && dialog.current.close()}>
      <div className="flex items-center justify-between">
        <h2 id="add-device-title">ახალი მოწყობილობის დამატება</h2>
        <button type="button" className="icon-button" aria-label="დახურვა" onClick={() => dialog.current.close()}><X size={18}/></button>
      </div>
      <ol>
        <li>დაამაგრეთ TaktiQ სენსორი დანადგარზე და ჩართეთ კვება.</li>
        <li>დააკავშირეთ სენსორი ქარხნის Wi-Fi ქსელთან და მიუთითეთ სერვერის მისამართი: <code>{location.origin}</code></li>
        <li>პირველივე მონაცემის მიღებისას მოწყობილობა ავტომატურად გამოჩნდება ამ სიაში.</li>
      </ol>
      <div className="limits-actions"><button type="button" className="primary" onClick={() => dialog.current.close()}>გასაგებია</button></div>
    </dialog>
  </>
}

function DeviceList({ devices, connection, open }) {
  return <div className="devices-page">
    <div className="section-title flex items-center">
      <h2>ყველა მოწყობილობა · {devices.length}</h2>
      <span className={'connection ' + connection}><i className="dot"/>{state[connection]}</span>
    </div>
    <div className="device-grid grid grid-cols-3">
      {devices.map(device => <Device key={device.id} device={device} onOpen={() => open(device.id)}/>)}
      <AddDevice/>
    </div>
  </div>
}

const readingRows = [
  { key: 'vibration', label: 'ვიბრაცია', unit: 'g', icon: Waves },
  { key: 'sound_db', label: 'ხმაური', unit: 'დბ', icon: AudioLines },
  { key: 'temperature', label: 'ტემპერატურა', unit: '°C', icon: Thermometer },
]

// The device's current readings that are above a limit, the worst level first
function breaches(device, limits) {
  if (!limits) return []
  return readingRows.flatMap(row => {
    const { warning, critical } = limits[row.key]
    const value = device[row.key]
    const level = value > critical ? 'critical' : warning !== null && value > warning ? 'warning' : null
    return level ? [{ ...row, value, level, limit: level === 'critical' ? critical : warning }] : []
  }).sort((a, b) => (a.level === 'critical' ? 0 : 1) - (b.level === 'critical' ? 0 : 1))
}

// the last reading's recorded status, raised when its values are above limits set since
const rank = ['normal', 'warning', 'critical']
const worst = (status, level) => rank.indexOf(level) > rank.indexOf(status) ? level : status

function LimitAlert({ over }) {
  if (!over.length) return null
  const level = over[0].level
  return <div role="alert" className={'surface limit-alert ' + level}>
    {level === 'critical' ? <Siren size={18}/> : <TriangleAlert size={18}/>}
    <span>
      <b>{level === 'critical' ? 'კრიტიკული ლიმიტი გადაჭარბებულია' : 'გაფრთხილების ლიმიტი გადაჭარბებულია'}</b>
      {' · '}{over.map(item => `${item.label} ${item.value} ${item.unit} > ${item.limit} ${item.unit}`).join(', ')}
    </span>
  </div>
}

// Edits the warning and critical limit of every reading; an empty warning means none
function LimitsForm({ limits, save, close }) {
  const [values, setValues] = useState(() => Object.fromEntries(readingRows.map(({ key }) =>
    [key, { warning: String(limits[key].warning ?? ''), critical: String(limits[key].critical) }])))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const edit = (key, level) => event => setValues({ ...values, [key]: { ...values[key], [level]: event.target.value } })

  async function submit(event) {
    event.preventDefault()
    const next = {}
    for (const { key, label } of readingRows) {
      const warning = values[key].warning.trim() === '' ? null : Number(values[key].warning)
      const critical = values[key].critical.trim() === '' ? NaN : Number(values[key].critical)
      if (!Number.isFinite(critical) || (warning !== null && !Number.isFinite(warning))) {
        return setError(label + ': შეიყვანეთ რიცხვი')
      }
      if (warning !== null && warning >= critical) {
        return setError(label + ': გაფრთხილება კრიტიკულ ლიმიტზე ნაკლები უნდა იყოს')
      }
      next[key] = { warning, critical }
    }
    setError('')
    setSaving(true)
    try {
      await save(next)
      close()
    } catch {
      setError('ლიმიტები ვერ შეინახა — სცადეთ თავიდან')
      setSaving(false)
    }
  }

  return <form className="limits-form" onSubmit={submit}>
    <table>
      <thead><tr><th>მაჩვენებელი</th><th>გაფრთხილება &gt;</th><th>კრიტიკული &gt;</th></tr></thead>
      <tbody>
        {readingRows.map(({ key, label, unit }) => <tr key={key}>
          <th scope="row">{label} <small>({unit})</small></th>
          <td><input type="number" step="any" inputMode="decimal" aria-label={label + ' — გაფრთხილება'}
            placeholder="არ არის" value={values[key].warning} onChange={edit(key, 'warning')}/></td>
          <td><input type="number" step="any" inputMode="decimal" required aria-label={label + ' — კრიტიკული'}
            value={values[key].critical} onChange={edit(key, 'critical')}/></td>
        </tr>)}
      </tbody>
    </table>
    {error && <p role="alert" className="limits-error">{error}</p>}
    <div className="limits-actions">
      <button type="button" onClick={close}>გაუქმება</button>
      <button type="submit" className="primary" disabled={saving}>{saving ? 'ინახება…' : 'შენახვა'}</button>
    </div>
  </form>
}

// Picture on the left, the device's properties on the right
function DeviceHero({ device, log, limits, over, saveLimits, offline }) {
  const line = device.name_ka.match(/\((.+)\)/)?.[1]
  const [editing, setEditing] = useState(false)
  const limitText = limit => [
    limit.warning !== null && 'გაფრთხილება > ' + limit.warning,
    'კრიტიკული > ' + limit.critical,
  ].filter(Boolean).join(' · ')
  return <section className="surface device-hero">
    <div className="hero-picture"><DevicePicture device={device}/></div>
    <div className="hero-info">
      <div className="log-title flex items-center">
        <h2 title={device.name_ka}>{deviceName(device.name_ka)}</h2>
        <Status status={worst(device.status, over[0]?.level)}/>
        {offline && <span className="connection offline"><i className="dot"/>დემო მონაცემები</span>}
        {limits && !editing && <button type="button" className="limits-button" onClick={() => setEditing(true)}>
          <SlidersHorizontal size={15}/>ლიმიტები
        </button>}
      </div>
      {line && <p className="hero-line">{line}</p>}
      {editing && <LimitsForm limits={limits} save={saveLimits} close={() => setEditing(false)}/>}
      <dl className="hero-props">
        {readingRows.map(({ key, label, unit, icon: Icon }) => <div key={key}>
          <dt><Icon size={15}/>{label}</dt>
          <dd>
            <b className={over.find(item => item.key === key)?.level}>{device[key]} {unit}</b>
            {limits && <small>{limitText(limits[key])} {unit}</small>}
          </dd>
        </div>)}
        <div>
          <dt><Clock size={15}/>ბოლო მონაცემი</dt>
          <dd><b>{device.last_seen.slice(11, 19)}</b><small>{dayLabel(device.last_seen.slice(0, 10))}</small></dd>
        </div>
        {log && <div>
          <dt><Wallet size={15}/>გაჩერების ღირებულება</dt>
          <dd><b>{gel(log.device.hourly_loss_gel)} / სთ</b></dd>
        </div>}
        <div>
          <dt><Fingerprint size={15}/>იდენტიფიკატორი</dt>
          <dd><code>{device.id}</code></dd>
        </div>
      </dl>
    </div>
  </section>
}

function DeviceLog({ device, theme, back }) {
  // null = the latest day; it reloads whenever the device reports, so new readings appear
  const [date, setDate] = useState(null)
  const [shown, setShown] = useState(PAGE)
  const { log, offline } = useDeviceLog(device, date, date ? '' : device.last_seen)
  // limits saved on this page; until then the device's limits from the log
  const [savedLimits, setSavedLimits] = useState(null)
  const limits = savedLimits ?? log?.limits
  const over = breaches(device, limits)
  // demo data has no server to save to, so the limits only apply on this page
  const saveLimits = async next => setSavedLimits(offline ? next : await saveDeviceLimits(device.id, next))
  const entries = log?.entries ?? []
  const count = severity => entries.filter(entry => entry.severity === severity).length
  // The chart shows the selected day's readings, or averages over a longer period
  const [period, setPeriod] = useState('day')
  const [custom, setCustom] = useState({ start: '', end: '' })
  const latest = log?.days[0]
  const range = !log || period === 'day' ? null
    : period === 'all' ? { start: '', end: '' }
    : period === 'custom' ? { start: custom.start || log.days.at(-1), end: custom.end || latest }
    : { start: shiftDay(latest, 1 - period), end: '' }
  // open-ended ranges reload when the device reports, like the latest day does
  const history = useDeviceHistory(device, range, range && !range.end ? device.last_seen : '')
  const readings = period === 'day'
    // the log is newest first; the chart runs left to right through the day
    ? entries.map(entry => ({ ...entry, timestamp: entry.time.slice(0, 5) })).reverse()
    : (history.history?.points ?? []).map(point => ({ ...point, timestamp: pointLabel(point.time) }))
  const chartTitle = period === 'day' || !history.history
    ? 'მუშაობა დროში · ' + (log ? dayLabel(log.date) : '')
    : `მუშაობა დროში · ${dayLabel(history.history.start)} – ${dayLabel(history.history.end)} · `
      + (history.history.bucket === 'hour' ? 'საათობრივი საშუალო' : 'დღიური საშუალო')
  const periodControl = <div className="period">
    <div role="group" aria-label="პერიოდი" className="period-buttons">
      {periods.map(item => <button key={item.id} type="button" aria-pressed={period === item.id}
        onClick={() => setPeriod(item.id)}>{item.label}</button>)}
    </div>
    {period === 'custom' && log && <div className="period-dates">
      <input type="date" aria-label="საწყისი თარიღი" value={range.start} min={log.days.at(-1)} max={range.end}
        onChange={event => setCustom({ ...custom, start: event.target.value })}/>
      <span>–</span>
      <input type="date" aria-label="საბოლოო თარიღი" value={range.end} min={range.start} max={latest}
        onChange={event => setCustom({ ...custom, end: event.target.value })}/>
    </div>}
  </div>

  function pick(day) {
    setDate(day === log.days[0] ? null : day)
    setShown(PAGE)
  }

  return <div className="devices-page">
    <button className="back-link" onClick={back}><ArrowLeft size={16}/>ყველა მოწყობილობა</button>
    <LimitAlert over={over}/>
    <DeviceHero device={device} log={log} limits={limits} over={over} saveLimits={saveLimits}
      offline={offline || history.offline}/>

    <section aria-label="თარიღის არჩევა" className="day-chips">
      <CalendarDays size={16}/>
      {(log?.days ?? []).map(day => <button key={day} aria-pressed={day === log.date} onClick={() => pick(day)}>
        {dayLabel(day)}
      </button>)}
    </section>

    {log ? <>
      <div className="log-summary">
        <span><b>{entries.length}</b> ჩანაწერი</span>
        <span className="warning"><i className="dot"/><b>{count('warning')}</b> გაფრთხილება</span>
        <span className="critical"><i className="dot"/><b>{count('critical')}</b> კრიტიკული</span>
      </div>

      {log.downtime.map(event => <div key={event.started_at} className="surface downtime">
        <TriangleAlert size={16}/>
        <span><b>გაჩერება {event.started_at.slice(11, 16)}–{event.ended_at.slice(11, 16)}</b> · {event.reason_ka}</span>
      </div>)}

      <Suspense fallback={<div className="surface trend"/>}>
        <Trend readings={readings} theme={theme} counts={[]} title={chartTitle} actions={periodControl}
          limits={limits}/>
      </Suspense>

      <section className="surface log-card">
        <h3 className="flex items-center gap-2"><ScrollText size={16}/>ჟურნალი · {dayLabel(log.date)}</h3>
        {entries.length ? <div className="log-scroll">
          <table className="log-table">
            <thead><tr>
              <th>დრო</th><th>ვიბრაცია</th><th>ხმაური</th><th>ტემპერატურა</th><th>სტატუსი</th><th>შენიშვნა</th>
            </tr></thead>
            <tbody>
              {entries.slice(0, shown).map((entry, index) => <tr key={entry.time + index} className={entry.severity}>
                <td><time>{entry.time}</time></td>
                <td>{entry.vibration} g</td>
                <td>{entry.sound_db} დბ</td>
                <td>{entry.temperature} °C</td>
                <td><Status status={entry.severity}/></td>
                <td className="note">
                  {entry.message_ka && <><CircleAlert size={14}/>{localized(entry.message_ka).split(' — ').pop()}</>}
                </td>
              </tr>)}
            </tbody>
          </table>
        </div> : <p className="muted empty">ამ დღეს ჩანაწერები არ არის</p>}
        {entries.length > shown && <button className="text-link more" onClick={() => setShown(shown + PAGE)}>
          მეტის ჩვენება ({entries.length - shown})
        </button>}
      </section>
    </> : <div className="surface log-card log-loading"/>}
  </div>
}

export default function Devices({ devices, connection, theme, selected, open }) {
  const device = devices.find(item => item.id === selected)
  if (selected && !device) return <div className="devices-page">
    <button className="back-link" onClick={() => open(null)}><ArrowLeft size={16}/>ყველა მოწყობილობა</button>
    <p className="muted">მოწყობილობა „{selected}“ ვერ მოიძებნა</p>
  </div>
  return device
    ? <DeviceLog key={device.id} device={device} theme={theme} back={() => open(null)}/>
    : <DeviceList devices={devices} connection={connection} open={open}/>
}
