const tbilisi = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Tbilisi', dateStyle: 'short', timeStyle: 'medium',
})

function localTime(milliseconds) {
  return tbilisi.format(milliseconds).replace(' ', 'T')
}

const cyclone = 'ციკლონი #1 (ცემენტის ხაზი)'
const reducer = 'რედუქტორი #2 (წისქვილი)'
const packaging = 'შესაფუთი ხაზი #3 (კვების წარმოება)'
const extruder = 'კაბელის ექსტრუდერი #4 (იზოლაციის ხაზი)'
const compressor = 'ჰაერის კომპრესორი #5 (ცენტრალური სისტემა)'
const kilnFan = 'ღუმელის ვენტილატორი #6 (ID Fan)'

// Same alert limits as the backend (LIMITS in database.py)
const DEMO_LIMITS = {
  vibration: { warning: 4.5, critical: 6.5 },
  sound_db: { warning: null, critical: 85 },
  temperature: { warning: 70, critical: 80 },
}

const DEMO_BASELINES = {
  'cyclone-01': { name_ka: cyclone, vibration: 2.4, sound_db: 71, temperature: 58, hourly_loss_gel: 640 },
  'reducer-02': { name_ka: reducer, vibration: 2.8, sound_db: 73, temperature: 61, hourly_loss_gel: 420 },
  'packaging-03': { name_ka: packaging, vibration: 1.6, sound_db: 65, temperature: 49, hourly_loss_gel: 290 },
  'extruder-04': { name_ka: extruder, vibration: 2.6, sound_db: 74, temperature: 68, hourly_loss_gel: 510 },
  'compressor-05': { name_ka: compressor, vibration: 2.1, sound_db: 76.5, temperature: 62, hourly_loss_gel: 380 },
  'kiln-fan-06': { name_ka: kilnFan, vibration: 3.1, sound_db: 79, temperature: 64, hourly_loss_gel: 720 },
}

// Same downtime hours and GEL rates as the seeded weekly report across all 6 devices.
const weeklyLoss = Math.round(
  (6 * 640 + 4.5 * 420 + 2.25 * 290 + (95 / 60) * 510 + (80 / 60) * 380 + (130 / 60) * 720) * 100,
) / 100

export function createDemoDashboard() {
  const now = Date.now()
  const last_seen = localTime(now)
  const minutesAgo = minutes => localTime(now - minutes * 60000)
  const vibration = [2.1, 2.4, 3, 2.5, 2.7, 2.3, 1.8, 2, 2.7, 3.3, 2.7, 2.4, 3, 3.6, 4.1, 5.3, 6.8, 3.8, 2.3, 2, 2.6, 2.9, 2.1, 2.4]
  const sound = [68, 71, 73, 70, 74, 77, 70, 67, 70, 76, 73, 68, 70, 72, 78, 80.2, 87.1, 74, 67, 69, 74, 76, 72, 71]
  const temperature = [56, 58, 59, 60, 58, 56, 54, 55, 57, 58, 61, 60, 59, 62, 65, 69.5, 71.2, 67, 63, 61, 58, 56, 57, 58]
  const events = [
    [10, kilnFan, 'warning', 'ღუმელის ვენტილატორზე ვიბრაციამ 5.2 g-ს მიაღწია.'],
    [15, packaging, 'warning', 'შესაფუთ ხაზზე ვიბრაცია 4.9 g-მდე გაიზარდა.'],
    [20, extruder, 'warning', 'კაბელის ექსტრუდერზე ტემპერატურა 72.1 °C-მდე გაიზარდა.'],
    [25, reducer, 'warning', 'რედუქტორის ტემპერატურამ 72.4 °C-ს მიაღწია.'],
    [35, cyclone, 'critical', 'ციკლონზე ვიბრაციამ 6.8 g-ს მიაღწია, ხმაურმა კი 87.1 დბ-ს.'],
  ]
  return {
    kpis: {
      active_devices: 6,
      uptime_percent: 97.9,
      alerts_today: events.filter(([minutes]) => minutesAgo(minutes).slice(0, 10) === last_seen.slice(0, 10)).length,
      estimated_loss_gel: weeklyLoss,
    },
    devices: [
      { id: 'cyclone-01', name_ka: cyclone, status: 'normal', vibration: 2.4, sound_db: 71, temperature: 58, last_seen },
      { id: 'reducer-02', name_ka: reducer, status: 'normal', vibration: 2.8, sound_db: 73, temperature: 61, last_seen },
      { id: 'packaging-03', name_ka: packaging, status: 'normal', vibration: 1.6, sound_db: 65, temperature: 49, last_seen },
      { id: 'extruder-04', name_ka: extruder, status: 'normal', vibration: 2.6, sound_db: 74, temperature: 68, last_seen },
      { id: 'compressor-05', name_ka: compressor, status: 'normal', vibration: 2.1, sound_db: 76.5, temperature: 62, last_seen },
      { id: 'kiln-fan-06', name_ka: kilnFan, status: 'normal', vibration: 3.1, sound_db: 79, temperature: 64, last_seen },
    ],
    recent_telemetry: vibration.map((value, index) => ({
      timestamp: minutesAgo((vibration.length - 1 - index) * 5).slice(11, 16),
      vibration: value, sound_db: sound[index], temperature: temperature[index],
    })),
    recent_alerts: events.map(([minutes, device_name_ka, severity, message_ka], index) => ({
      id: events.length - index, device_name_ka, severity, message_ka, timestamp: minutesAgo(minutes).slice(11, 16),
    })),
  }
}

// Offline stand-in for GET /api/devices/{id}/log: hourly readings around the device's
// current values for the last 7 days, with the same thresholds as the backend.
const demoDevice = device => ({
  id: device.id, name_ka: device.name_ka, hourly_loss_gel: DEMO_BASELINES[device.id]?.hourly_loss_gel ?? 0,
})

export function demoDeviceLog(device, date) {
  const now = Date.now()
  const days = Array.from({ length: 7 }, (_, index) => localTime(now - index * 86400000).slice(0, 10))
  const day = date || days[0]
  const lastHour = day === days[0] ? Number(localTime(now).slice(11, 13)) : 23
  let seed = [...device.id + day].reduce((total, char) => total * 31 + char.charCodeAt(0), 7) >>> 0
  const noise = spread => {
    seed = (seed * 1103515245 + 12345) >>> 0
    return (seed / 2 ** 32 - 0.5) * 2 * spread
  }
  const entries = []
  for (let hour = lastHour; hour >= 0; hour--) {
    const spike = hour === 14 && day === days[2]
    const vibration = +(spike ? 5.2 : device.vibration + noise(0.4)).toFixed(2)
    const sound_db = +(device.sound_db + noise(2.5)).toFixed(1)
    const temperature = +(device.temperature + noise(2.5)).toFixed(1)
    const readings = { vibration, sound_db, temperature }
    const above = level => Object.entries(DEMO_LIMITS).some(([key, limit]) => limit[level] !== null && readings[key] > limit[level])
    const severity = above('critical') ? 'critical' : above('warning') ? 'warning' : 'normal'
    entries.push({
      time: String(hour).padStart(2, '0') + ':00:00', vibration, sound_db, temperature, severity,
      message_ka: severity === 'normal' ? null : `გაფრთხილება მოწყობილობაზე „${device.name_ka}“ — ვიბრაცია ${vibration} g.`,
    })
  }
  return { device: demoDevice(device), date: day, days, limits: DEMO_LIMITS, entries, downtime: [] }
}
// Same buckets as the backend: hourly averages up to 14 days, daily beyond that
export function demoDeviceHistory(device, range) {
  const { days } = demoDeviceLog(device, null)
  const start = range?.start || days.at(-1)
  const end = range?.end || days[0]
  const span = (Date.parse(end) - Date.parse(start)) / 86400000 + 1
  const bucket = span <= 14 ? 'hour' : 'day'
  const points = days.filter(day => day >= start && day <= end).reverse().flatMap(day => {
    const hours = demoDeviceLog(device, day).entries.reverse()
      .map(entry => ({ ...entry, time: day + 'T' + entry.time.slice(0, 2) }))
    if (bucket === 'hour') return hours.map(({ time, vibration, sound_db, temperature }) => ({ time, vibration, sound_db, temperature }))
    const mean = (key, digits) => +(hours.reduce((total, entry) => total + entry[key], 0) / hours.length).toFixed(digits)
    return [{ time: day, vibration: mean('vibration', 2), sound_db: mean('sound_db', 1), temperature: mean('temperature', 1) }]
  })
  return { device: demoDevice(device), start, end, bucket, points }
}

export function simulateDemo(dashboard, type, deviceId = 'cyclone-01') {
  const last_seen = localTime(Date.now())
  const timestamp = last_seen.slice(11, 16)
  const base = DEMO_BASELINES[deviceId] ?? DEMO_BASELINES['cyclone-01']
  const readings = {
    jam: { vibration: 9.4, sound_db: 93.2, temperature: 76.5 },
    overheat: { vibration: 3.6, sound_db: 79, temperature: 94.5 },
    reset: { vibration: base.vibration, sound_db: base.sound_db, temperature: base.temperature },
  }[type]
  const status = type === 'reset' ? 'normal' : 'critical'
  const target = dashboard.devices.find(device => device.id === deviceId)
  const targetName = target?.name_ka || base.name_ka
  const shortName = targetName.split(' (')[0]
  const devices = dashboard.devices.map(device =>
    device.id === deviceId ? { ...device, ...readings, status, last_seen } : device,
  )
  const result = {
    ...dashboard,
    devices,
    recent_telemetry: deviceId === 'cyclone-01'
      ? [...dashboard.recent_telemetry.slice(-23), { timestamp, ...readings }]
      : dashboard.recent_telemetry,
  }
  if (type === 'reset') return result

  const alert = {
    id: Math.max(0, ...dashboard.recent_alerts.map(item => item.id)) + 1,
    timestamp,
    device_name_ka: targetName,
    severity: status,
    message_ka: type === 'jam'
      ? `${shortName} გაიჭედა — ვიბრაცია 9.4 g, ხმაური 93.2 დბ.`
      : `${shortName} გადახურდა — ტემპერატურა 94.5 °C.`,
  }
  result.recent_alerts = [alert, ...dashboard.recent_alerts.slice(0, 9)]
  result.kpis = { ...dashboard.kpis, alerts_today: dashboard.kpis.alerts_today + 1 }
  return result
}

export function applyTelemetryDemo(dashboard, reading) {
  const { device_id, vibration, sound_db, temperature } = reading
  const last_seen = localTime(Date.now())
  const timestamp = last_seen.slice(11, 16)
  const severity = vibration > 6.5 || sound_db > 85 || temperature > 80
    ? 'critical'
    : vibration > 4.5 || temperature > 70 ? 'warning' : 'normal'

  const target = dashboard.devices.find(device => device.id === device_id)
  const deviceNameKa = target?.name_ka || cyclone
  const devices = dashboard.devices.map(device =>
    device.id === device_id
      ? { ...device, vibration, sound_db, temperature, status: severity, last_seen }
      : device,
  )
  const result = {
    ...dashboard,
    devices,
    recent_telemetry: device_id === 'cyclone-01'
      ? [...dashboard.recent_telemetry.slice(-23), { timestamp, vibration, sound_db, temperature }]
      : dashboard.recent_telemetry,
  }
  if (severity === 'normal') return result

  const parts = []
  if (vibration > (severity === 'critical' ? 6.5 : 4.5)) parts.push(`ვიბრაცია ${vibration} g`)
  if (sound_db > 85) parts.push(`ხმაურის დონე ${sound_db} დბ`)
  if (temperature > (severity === 'critical' ? 80 : 70)) parts.push(`ტემპერატურა ${temperature} °C`)
  const prefix = severity === 'critical' ? 'კრიტიკული განგაში' : 'გაფრთხილება'
  const alert = {
    id: Math.max(0, ...dashboard.recent_alerts.map(item => item.id)) + 1,
    timestamp,
    device_name_ka: deviceNameKa,
    severity,
    message_ka: `${prefix} მოწყობილობაზე „${deviceNameKa}“ — ${parts.join(', ') || `ხმაურის დონე ${sound_db} დბ`}.`,
  }
  result.recent_alerts = [alert, ...dashboard.recent_alerts.slice(0, 9)]
  result.kpis = { ...dashboard.kpis, alerts_today: dashboard.kpis.alerts_today + 1 }
  return result
}

const DECISION_DEVICES = {
  'cyclone-01': { name_ka: cyclone, short: 'ციკლონი #1', rate: 640 },
  'reducer-02': { name_ka: reducer, short: 'რედუქტორი #2', rate: 420 },
  'packaging-03': { name_ka: packaging, short: 'შესაფუთი ხაზი #3', rate: 290 },
  'extruder-04': { name_ka: extruder, short: 'კაბელის ექსტრუდერი #4', rate: 510 },
  'compressor-05': { name_ka: compressor, short: 'ჰაერის კომპრესორი #5', rate: 380 },
  'kiln-fan-06': { name_ka: kilnFan, short: 'ღუმელის ვენტილატორი #6', rate: 720 },
}

const ISSUE_PROFILES = {
  jam: { label_ka: 'გაჭედვა', service_ka: 'კონუსის გაწმენდა და სერვისი', mult: 1.0 },
  overheat: { label_ka: 'გადახურება', service_ka: 'გაგრილებისა და შეზეთვის სერვისი', mult: 1.12 },
  bearing_wear: { label_ka: 'საკისრის ცვეთა', service_ka: 'საკისრის შემოწმება და შეცვლა', mult: 0.94 },
}

export function demoSimulateDecisions({ device_id = 'cyclone-01', issue_type = 'jam', shift_hours_left = 4 }) {
  const dev = DECISION_DEVICES[device_id] ?? { name_ka: device_id, short: device_id, rate: 640 }
  const issue = ISSUE_PROFILES[issue_type] ?? ISSUE_PROFILES.jam
  const shift = Math.max(1, Math.min(24, Math.round(Number(shift_hours_left) || 4)))
  const throttleHours = Math.min(shift, 5)
  const idleStart = Math.min(38.5 + shift, 65.0)
  const round2 = v => Math.round(v * 100) / 100

  const safeLoss = round2(2.0 * dev.rate * issue.mult)
  const throttleLoss = round2(0.30 * throttleHours * dev.rate * issue.mult)
  const ignoreLoss = round2(14.0 * dev.rate * issue.mult)

  const baseBlocks = [
    { id: 'base-1', label_ka: 'ID ვენტილატორი · საკისრის შემოწმება', start: 6.0, duration: 7.0, status: 'done', shifted: false },
    { id: 'base-2', label_ka: 'ციკლონი #1 · წინა ცვლის პროფილაქტიკა', start: 18.0, duration: 8.0, status: 'done', shifted: false },
    { id: 'base-3', label_ka: 'კომპრესორი · ფილტრის შეცვლა', start: 56.0, duration: 4.0, status: 'planned', shifted: false },
  ]

  return {
    device_id,
    device_name_ka: dev.name_ka,
    hourly_loss_gel: dev.rate,
    issue_type,
    shift_hours_left: shift,
    scenarios: [
      {
        id: 'safe_stop',
        title_ka: 'დაუყოვნებლივი გაჩერება და სერვისი',
        recommended: false,
        risk_level: 'low',
        deadlines_protected: false,
        deadline_label_ka: '1 კლიენტის შეკვეთა გადაიდება 2 სთ-ით',
        estimated_loss_gel: safeLoss,
        savings_vs_ignore_gel: round2(ignoreLoss - safeLoss),
        summary_ka: `2-საათიანი გეგმიური გაჩერება (${issue.service_ka}). ავარიის რისკი 0%-ია, თუმცა მიმდინარე შეკვეთა 2 საათით გადაიდება.`,
        gantt_blocks: [
          ...baseBlocks,
          { id: 'act-stop', label_ka: `${dev.short}: დაუყოვნებლივი გაჩერება (2 სთ)`, start: 38.5, duration: 2.0, status: 'active', shifted: true },
          { id: 'act-order-delay', label_ka: 'კლიენტის შეკვეთა #412 (+2 სთ გადადება)', start: 40.5, duration: 6.0, status: 'late', shifted: true },
          { id: 'act-resume', label_ka: `${dev.short}: სტანდარტულ რეჟიმში მუშაობა`, start: 46.5, duration: 7.5, status: 'planned', shifted: false },
        ],
      },
      {
        id: 'smart_throttle',
        title_ka: 'ჭკვიანი დატვირთვის შემცირება — რეკომენდებული',
        recommended: true,
        risk_level: 'low',
        deadlines_protected: true,
        deadline_label_ka: 'ვადები დაცულია',
        estimated_loss_gel: throttleLoss,
        savings_vs_ignore_gel: round2(ignoreLoss - throttleLoss),
        summary_ka: `დანადგარი იმუშავებს 70% დატვირთვით მომდევნო თავისუფალ ფანჯრამდე (${shift} სთ). ყველა შეკვეთა დროულად ჩაბარდება, სერვისი კი გადავა თავისუფალ ინტერვალში.`,
        gantt_blocks: [
          ...baseBlocks,
          { id: 'act-throttle', label_ka: `${dev.short}: 70% დატვირთვით უსაფრთხო მუშაობა`, start: 38.5, duration: shift, status: 'active', shifted: true },
          { id: 'act-order-ok', label_ka: 'კლიენტის შეკვეთა #412 (ვადაში ჩაბარება)', start: 38.5, duration: Math.min(shift, 5.0), status: 'planned', shifted: false },
          { id: 'act-idle-svc', label_ka: `${dev.short}: ${issue.service_ka} (თავისუფალ ფანჯარაში)`, start: idleStart, duration: 2.5, status: 'shifted', shifted: true },
        ],
      },
      {
        id: 'ignore_risk',
        title_ka: 'გაგრძელება რეაგირების გარეშე',
        recommended: false,
        risk_level: 'high',
        deadlines_protected: false,
        deadline_label_ka: '3 შეკვეთის ჩაშლის რისკი (12 სთ გაჩერება)',
        estimated_loss_gel: ignoreLoss,
        savings_vs_ignore_gel: 0.0,
        summary_ka: `კატასტროფული დაზიანების მაღალი რისკი (${issue.label_ka}). მოსალოდნელია 12-საათიანი ავარიული გაჩერება და ~7-ჯერ მეტი საგანგებო ზარალი.`,
        gantt_blocks: [
          ...baseBlocks,
          { id: 'act-risk-run', label_ka: `${dev.short}: სრული დატვირთვა (რისკის ზონა)`, start: 38.5, duration: 2.5, status: 'late', shifted: false },
          { id: 'act-crash', label_ka: `${dev.short}: 12 სთ ავარიული გაჩერება (${issue.label_ka})`, start: 41.0, duration: 12.0, status: 'emergency', shifted: true },
          { id: 'act-missed', label_ka: '3 შეკვეთის გადადება და აღდგენა', start: 53.0, duration: 10.0, status: 'late', shifted: true },
        ],
      },
    ],
  }
}

export function demoAnalytics(question, dashboard) {
  const { devices, kpis, recent_alerts } = dashboard
  const critical = devices.filter(device => device.status === 'critical')
  if (/რისკ|ყველაზე დიდ რისკ/i.test(question)) {
    const risky = critical[0] || devices.find(device => device.status === 'warning') || devices[0]
    return {
      answer_ka: critical.length
        ? `დღეს ყველაზე დიდ რისკშია ${critical.map(device => device.name_ka).join(', ')} — დაფიქსირებულია კრიტიკული გადახრა (ვიბრაცია ${risky.vibration} g, ხმაური ${risky.sound_db} დბ).`
        : `ბოლო 7 დღისა და მიმდინარე ტელემეტრიის მიხედვით ყველაზე მაღალი რისკი აქვს მოწყობილობას ${cyclone} (640 ₾/სთ გაჩერების ზარალი და განმეორებადი გაჭედვის სიგნალები).`,
      highlights: [
        `პრიორიტეტი #1 — ${risky.name_ka}`,
        `მიმდინარე მაჩვენებლები — ${risky.vibration} g · ${risky.sound_db} დბ · ${risky.temperature} °C`,
        `დღევანდელი განგაშები — ${kpis.alerts_today}`,
      ],
      recommendation_ka: 'ჩაატარეთ ცოცხალი აკუსტიკური სკანირება საიმედოობის ხედში და გადაამოწმეთ What-If გადაწყვეტილების სიმულატორით ოპტიმალური გაჩერების ფანჯარა.',
    }
  }
  if (/შევამცირ|ფინანსურ.*ზარალ|ზარალ.*შემცირ/i.test(question)) {
    return {
      answer_ka: `გაჩერების ფინანსური ზარალის შემცირება ყველაზე ეფექტიანია ${cyclone}-ზე (640 ₾/სთ). ავარიული 12-საათიანი გაჩერების ნაცვლად 70%-იან რეჟიმზე გადაყვანა და სერვისის თავისუფალ ფანჯარაში გადატანა ზარალს ~85%-ით ამცირებს.`,
      highlights: [
        'ციკლონი #1 — 640 ₾/სთ (ყველაზე მაღალი ტარიფი)',
        'ჭკვიანი დატვირთვის შემცირება — ვადები დაცულია',
        `ბოლო 7 დღის ზარალი — ${kpis.estimated_loss_gel.toLocaleString('ka-GE')} ₾`,
      ],
      recommendation_ka: 'გახსენით მექანიკოსის ხედში What-If გადაწყვეტილების სიმულატორი, შეადარეთ 3 სცენარი და დაამტკიცეთ თავისუფალ ფანჯარაში დაგეგმილი სერვისი.',
    }
  }
  if (/განგაშ|გაფრთხილებ|ანომალი|მდგომარეობ|კრიტიკულ|გაჭედ|alert/i.test(question)) {
    return {
      answer_ka: critical.length
        ? `კრიტიკულ მდგომარეობაშია ${critical.map(device => device.name_ka).join(', ')}.`
        : 'ამჟამად არცერთი მოწყობილობა არ არის კრიტიკულ მდგომარეობაში.',
      highlights: [`დღევანდელი განგაშები — ${kpis.alerts_today}`, ...recent_alerts.slice(0, 2).map(item => `${item.timestamp} · ${item.message_ka}`)],
      recommendation_ka: 'შეადარეთ განგაშების დრო ხაზის დატვირთვას და გადაამოწმეთ განმეორებადი გადახრები.',
    }
  }
  if (/ვიბრაცი|ტემპერატურ|ხმაურ|გადახურ|გაზომვ|სენსორ/i.test(question)) {
    return {
      answer_ka: 'ბოლო გაზომვების მიხედვით დანადგარებზე ასეთი მაჩვენებლები დაფიქსირდა.',
      highlights: devices.map(device => `${device.name_ka} — ${device.vibration} g · ${device.sound_db} დბ · ${device.temperature} °C`),
      recommendation_ka: 'შეადარეთ მაჩვენებლები იმავე დანადგარის მონაცემებს ნორმალური დატვირთვისას.',
    }
  }
  const total = kpis.estimated_loss_gel.toLocaleString('ka-GE')
  if (kpis.estimated_loss_gel !== weeklyLoss) {
    return {
      answer_ka: `ბოლო 7 დღეში სავარაუდო დანაკარგმა ${total} ₾ შეადგინა. ცალკეული ხაზების დანაკარგების შედარებისთვის საჭიროა გაჩერებების ჟურნალი.`,
      highlights: [`ეფექტიანობა — ${kpis.uptime_percent}%`, `დღევანდელი განგაშები — ${kpis.alerts_today}`],
      recommendation_ka: 'თითოეული ხაზის გაჩერების დრო გაამრავლეთ ამ ხაზის ერთსაათიანი გაჩერების ხარჯზე.',
    }
  }
  const unitCost = /თვითღირებულებ|გაძვირ|ხარჯ/.test(question)
  return {
    answer_ka: unitCost
      ? 'თვითღირებულების ზრდის ერთ-ერთი შესაძლო მიზეზი ხაზის გაჩერებაა. ამ დროს ნაკლები ერთეული იწარმოება, ფიქსირებული ხარჯები კი იგივე რჩება.'
      : `ბოლო 7 დღეში სავარაუდო დანაკარგმა ${total} ₾ შეადგინა. ყველაზე დიდი დანაკარგი ცემენტის ხაზზეა, სადაც მტვრის დაგროვებისა და არხის გადატვირთვის გამო ციკლონი ორჯერ გაჩერდა.`,
    highlights: [`ჯამური დანაკარგი — ${total} ₾`, 'ციკლონი #1 — 6 საათი · 3 840 ₾', `ეფექტიანობა — ${kpis.uptime_percent}%`],
    recommendation_ka: unitCost
      ? 'შეადარეთ თითოეულ ცვლაში გამოშვებული პროდუქციის რაოდენობა გაჩერების ხანგრძლივობასა და ენერგიის ხარჯს.'
      : 'დაგეგმეთ ციკლონის გამტანი არხის შემოწმება. გაჩერების დროის ერთი საათით შემცირება დაახლოებით 640 ₾-ს დაგიზოგავთ.',
  }
}
