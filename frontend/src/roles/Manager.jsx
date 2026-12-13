import { useMemo, useState } from 'react'
import { ChevronRight, Clock, Cog, Gauge, Map as MapIcon, PiggyBank, Radio, Thermometer, TrendingDown, Waves, Wind, Zap } from 'lucide-react'
import { assets, fromLive, losses, managerStats, savings, statuses } from './data'
import { Panel, Stat, StatusTag, num } from './ui'

const deviceIcons = { Motor: Cog, Power: Zap, Thermo: Thermometer, Air: Wind, Bridge: Gauge }
const art = { 'cyclone-01': 'cyclone', 'reducer-02': 'reducer', 'packaging-03': 'packaging' }
const renderArt = {
  'extruder-04': '/showcase/img/extruder-04.png',
  'compressor-05': '/showcase/img/compressor-05.png',
  compressor: '/showcase/img/compressor-05.png',
  'kiln-fan-06': '/showcase/img/kiln-fan-06.png',
  'id-fan': '/showcase/img/kiln-fan-06.png',
}
const criticality = ['', 'მაღალი', 'საშუალო', 'დაბალი']

// Live devices follow the real-time feed, so an anomaly turns their plant-map pin red too.
const LIVE_ALIASES = {
  'id-fan': 'kiln-fan-06',
  compressor: 'compressor-05',
}

function withLive(devices) {
  const live = Object.fromEntries(devices.map(device => [device.id, device]))
  return assets.map(asset => {
    const device = live[asset.id] ?? live[LIVE_ALIASES[asset.id]]
    return device
      ? { ...asset, live: true, status: fromLive[device.status] ?? asset.status, temp: device.temperature, vib: device.vibration }
      : asset
  })
}

function PlantPlan() {
  return <svg className="plan" viewBox="0 0 1000 520" aria-hidden="true">
    <defs>
      <pattern id="yard" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="10" className="hatch"/>
      </pattern>
    </defs>
    <path className="road" d="M22 330 H330 V506 M330 330 H560 V340 H982 M560 32 V340"/>
    <polygon className="site" points="22,32 978,32 982,506 22,506"/>
    <rect className="bld" x="48" y="64" width="150" height="70" rx="4"/><text x="48" y="152">ოფისი და ლაბორატორია</text>
    <rect className="yard" x="44" y="352" width="170" height="128" rx="4"/><text x="44" y="497">ნედლეულის ეზო</text>
    <path className="belt" d="M200 400 L330 300"/>
    <rect className="bld" x="232" y="228" width="78" height="52" rx="4"/>
    <rect className="bld" x="330" y="212" width="120" height="100" rx="4"/>
    <rect className="bld" x="398" y="78" width="54" height="54" rx="4"/>
    <rect className="bld strong" x="482" y="62" width="88" height="190" rx="4"/><text x="482" y="54">წინაგამათბობელი</text>
    <rect className="bld" x="360" y="382" width="92" height="60" rx="4"/><text x="360" y="460">ელექტროკარადები</text>
    <g transform="rotate(4 685 267)"><rect className="bld strong" x="572" y="252" width="228" height="32" rx="16"/></g>
    <text x="600" y="314">მბრუნავი ღუმელი</text>
    <rect className="bld" x="812" y="228" width="88" height="80" rx="4"/><text x="812" y="222">კლინკერის მაცივარი</text>
    <rect className="bld" x="574" y="356" width="208" height="112" rx="4"/><text x="574" y="486">ცემენტის წისქვილი</text>
    <circle className="bld" cx="830" cy="395" r="27"/><circle className="bld" cx="892" cy="395" r="27"/>
    <circle className="bld" cx="954" cy="395" r="20"/><text x="806" y="356">სილოსები</text>
    <rect className="bld" x="812" y="446" width="156" height="50" rx="4"/>
  </svg>
}

function AssetCard({ asset, openReliability }) {
  const Icon = deviceIcons[asset.device]
  const seen = asset.status === 'offline' ? '3 სთ წინ' : asset.live ? 'ახლახან' : '2 წთ წინ'
  return <article className="asset-card surface" aria-live="polite">
    <div className="card-tags">
      <StatusTag status={asset.status}/>
      <span className="plain-tag">კრიტიკულობა {asset.crit}, {criticality[asset.crit]}</span>
    </div>
    <div className="asset-body">
      <div className="asset-photo">
        {art[asset.id]
          ? <div className={'machine ' + art[asset.id]}/>
          : renderArt[asset.id]
          ? <img className="machine machine-render" src={renderArt[asset.id]} alt="" aria-hidden="true"/>
          : <Icon size={34}/>}
      </div>
      <div className="asset-info">
        <p className="asset-name">{asset.name}</p>
        <h3>{asset.part}</h3>
        <div className="asset-reads">
          <span><Thermometer size={15}/>{asset.temp ?? '—'} °C</span>
          <span><Waves size={15}/>{asset.vib} g</span>
          <span><Clock size={15}/>{num(asset.hours)} სთ</span>
        </div>
        <p className="asset-meta"><Radio size={14}/>TaktiQ {asset.device} · {asset.sensor}, ბოლო მონაცემი {seen}</p>
        {asset.insights > 0 && <button className="text-link" onClick={openReliability}>
          {asset.insights} AI რჩევა <ChevronRight size={14}/>
        </button>}
      </div>
    </div>
  </article>
}

function StatusBar({ items }) {
  return <div className="status-bar">
    {Object.keys(statuses).map(status => {
      const count = items.filter(item => item.status === status).length
      return <div key={status} className={'st-' + status}>
        <i/>
        <span><b>{statuses[status]}</b><small>{count} დანადგარი, {Math.round(count / items.length * 100)}%</small></span>
      </div>
    })}
  </div>
}

export default function Manager({ devices, openRole }) {
  const items = useMemo(() => withLive(devices), [devices])
  const [pick, setPick] = useState(null)
  const selected = items.find(item => item.id === pick)
    ?? items.find(item => item.status === 'alarm') ?? items.find(item => item.id === 'id-fan')
  const top = losses[0].value
  return <div className="role-view manager">
    <div className="role-stats">{managerStats.map(stat => <Stat key={stat.label} {...stat}/>)}</div>
    <Panel className="map-panel" title="ქარხნის რუკა" icon={MapIcon} aside="ცემენტის ქარხანა · 16 დანადგარი · 5 ტიპის სენსორი">
      <div className="plant-map">
        <PlantPlan/>
        {items.map(item => {
          const Icon = deviceIcons[item.device]
          const active = item.id === selected.id
          return <button key={item.id} className={'pin st-' + item.status + (active ? ' selected' : '')}
            style={{ left: item.x / 10 + '%', top: item.y / 5.2 + '%' }} aria-pressed={active}
            aria-label={item.name + ', ' + statuses[item.status]} title={item.name}
            onMouseEnter={() => setPick(item.id)} onFocus={() => setPick(item.id)} onClick={() => setPick(item.id)}>
            <Icon size={17}/>
          </button>
        })}
        <AssetCard asset={selected} openReliability={() => openRole('reliability')}/>
      </div>
      <StatusBar items={items}/>
    </Panel>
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
