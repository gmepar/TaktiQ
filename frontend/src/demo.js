const tbilisi = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Tbilisi', dateStyle: 'short', timeStyle: 'medium',
})

function localTime(milliseconds) {
  return tbilisi.format(milliseconds).replace(' ', 'T')
}

const cyclone = 'ციკლონი #1 (ცემენტის ხაზი)'
const reducer = 'რედუქტორი #2 (წისქვილი)'
const packaging = 'შესაფუთი ხაზი #3 (კვების წარმოება)'
// Same downtime hours and GEL rates as the seeded weekly report.
const weeklyLoss = 6 * 640 + 4.5 * 420 + 2.25 * 290

export function createDemoDashboard() {
  const now = Date.now()
  const last_seen = localTime(now)
  const minutesAgo = minutes => localTime(now - minutes * 60000)
  const vibration = [2.1, 2.4, 3, 2.5, 2.7, 2.3, 1.8, 2, 2.7, 3.3, 2.7, 2.4, 3, 3.6, 4.1, 5.3, 6.8, 3.8, 2.3, 2, 2.6, 2.9, 2.1, 2.4]
  const sound = [68, 71, 73, 70, 74, 77, 70, 67, 70, 76, 73, 68, 70, 72, 78, 80.2, 87.1, 74, 67, 69, 74, 76, 72, 71]
  const temperature = [56, 58, 59, 60, 58, 56, 54, 55, 57, 58, 61, 60, 59, 62, 65, 69.5, 71.2, 67, 63, 61, 58, 56, 57, 58]
  const events = [
    [15, packaging, 'warning', 'შესაფუთ ხაზზე ვიბრაცია 4.9 g-მდე გაიზარდა.'],
    [25, reducer, 'warning', 'რედუქტორის ტემპერატურამ 72.4 °C-ს მიაღწია.'],
    [35, cyclone, 'critical', 'ციკლონზე ვიბრაციამ 6.8 g-ს მიაღწია, ხმაურმა კი 87.1 დბ-ს.'],
    [40, cyclone, 'warning', 'ციკლონზე ვიბრაცია 5.3 g-მდე გაიზარდა.'],
  ]
  return {
    kpis: {
      active_devices: 3,
      uptime_percent: 97.5,
      alerts_today: events.filter(([minutes]) => minutesAgo(minutes).slice(0, 10) === last_seen.slice(0, 10)).length,
      estimated_loss_gel: weeklyLoss,
    },
    devices: [
      { id: 'cyclone-01', name_ka: cyclone, status: 'normal', vibration: 2.4, sound_db: 71, temperature: 58, last_seen },
      { id: 'reducer-02', name_ka: reducer, status: 'normal', vibration: 2.8, sound_db: 73, temperature: 61, last_seen },
      { id: 'packaging-03', name_ka: packaging, status: 'normal', vibration: 1.6, sound_db: 65, temperature: 49, last_seen },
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
    const severity = vibration > 6.5 || sound_db > 85 || temperature > 80 ? 'critical'
      : vibration > 4.5 || temperature > 70 ? 'warning' : 'normal'
    entries.push({
      time: String(hour).padStart(2, '0') + ':00:00', vibration, sound_db, temperature, severity,
      message_ka: severity === 'normal' ? null : `გაფრთხილება მოწყობილობაზე „${device.name_ka}“ — ვიბრაცია ${vibration} g.`,
    })
  }
  return { device: { id: device.id, name_ka: device.name_ka }, date: day, days, entries, downtime: [] }
}

export function simulateDemo(dashboard, type) {
  const last_seen = localTime(Date.now())
  const timestamp = last_seen.slice(11, 16)
  const readings = {
    jam: { vibration: 9.4, sound_db: 93.2, temperature: 76.5 },
    overheat: { vibration: 3.6, sound_db: 79, temperature: 94.5 },
    reset: { vibration: 2.4, sound_db: 71, temperature: 58 },
  }[type]
  const status = type === 'reset' ? 'normal' : 'critical'
  const devices = dashboard.devices.map(device =>
    device.id === 'cyclone-01' ? { ...device, ...readings, status, last_seen } : device,
  )
  const result = {
    ...dashboard, devices,
    recent_telemetry: [...dashboard.recent_telemetry.slice(-23), { timestamp, ...readings }],
  }
  if (type === 'reset') return result

  const alert = {
    id: Math.max(0, ...dashboard.recent_alerts.map(item => item.id)) + 1,
    timestamp, device_name_ka: cyclone, severity: status,
    message_ka: type === 'jam'
      ? 'ციკლონი #1 გაიჭედა — ვიბრაცია 9.4 g, ხმაური 93.2 დბ.'
      : 'ციკლონი #1 გადახურდა — ტემპერატურა 94.5 °C.',
  }
  result.recent_alerts = [alert, ...dashboard.recent_alerts.slice(0, 9)]
  result.kpis = { ...dashboard.kpis, alerts_today: dashboard.kpis.alerts_today + 1 }
  return result
}

const components = {
  vibration: { name: 'MPU6050', purpose_ka: 'ვიბრაციის გაზომვა', price_gel: 18, match: /ვიბრაცი|რხევ|vibrat/i,
    rule: 'ვიბრაცია > 4.5 g → გაფრთხილება, > 6.5 g → კრიტიკული განგაში' },
  sound: { name: 'INMP441', purpose_ka: 'ხმაურის დონის გაზომვა', price_gel: 24, match: /ხმა|ხმის|აკუსტიკ|sound|noise/i,
    rule: 'ხმაური > 85 დბ → კრიტიკული განგაში' },
  temperature: { name: 'DS18B20', purpose_ka: 'ზედაპირის ტემპერატურის კონტროლი', price_gel: 20, match: /ტემპერატურ|გადახურ|სითბ|temperature/i,
    rule: 'ტემპერატურა > 70 °C → გაფრთხილება, > 80 °C → კრიტიკული განგაში' },
  count: { name: 'E18-D80NK', purpose_ka: 'პროდუქციის დათვლა ოპტიკური სენსორით', price_gel: 29, match: /აღრიცხვ|დათვლ|რაოდენობ|count/i,
    rule: 'ჩართულ ხაზზე 30 წამში პროდუქტი არ გავიდა → გაჭედვის გაფრთხილება' },
  humidity: { name: 'SHT31', purpose_ka: 'ჰაერის ტენიანობის გაზომვა', price_gel: 28, match: /ტენიანობ|humidity/i,
    rule: 'ფარდობითი ტენიანობა > 80% → გაფრთხილება' },
}

export function demoBlueprint(prompt) {
  const profiles = [
    [/ციკლონ|ცემენტ|cyclone/i, 'CycloneGuard', ['vibration', 'sound', 'temperature'], 'მოდული ციკლონის გარე კედელზე მაგრდება და გაჭედვის ადრეულ ნიშნებს აფიქსირებს.'],
    [/შესაფუთ|შეფუთ|კვების|დაფასო|კონვეიერ|packag/i, 'PackGuard', ['count', 'temperature'], 'ოპტიკური სენსორი ხაზიდან გამოსულ პროდუქტს ითვლის და ნაკადის შეწყვეტას აფიქსირებს.'],
    [/წისქვილ|რედუქტორ|reducer/i, 'GearGuard', ['vibration', 'temperature'], 'საკისართან დამაგრებული მოდული რედუქტორის ვიბრაციასა და ტემპერატურას ზომავს.'],
  ]
  const [, model = 'Monitor', defaults, summary] = profiles.find(([match]) => match.test(prompt)) ?? []
  const selected = new Set(defaults)
  for (const [key, component] of Object.entries(components)) {
    if (component.match.test(prompt)) selected.add(key)
  }
  const parts = Array.from(selected.size ? selected : ['vibration', 'temperature'], key => components[key])
  const large = parts.length > 3
  return {
    device_name_ka: `TaktiQ ${model} v1`,
    summary_ka: summary ?? 'მოდული სენსორების მონაცემებს ყოველ ორ წამში აგზავნის და ზღვრის გადაჭარბებისას ადგილზე რთავს განგაშს.',
    sensors: parts.map(({ name, purpose_ka, price_gel }) => ({ name, purpose_ka, price_gel })),
    mcu: 'ESP32-WROOM',
    enclosure: {
      material: 'PETG (მტვრისგან დამცავი შუასადებით)',
      dimensions_mm: large ? '110x70x45' : '85x55x35',
      formwright_url: (import.meta.env.VITE_FORMWRIGHT_URL || 'http://localhost:5400/').replace(/\/+$/, '') + '/?' + new URLSearchParams({ device: prompt, lang: 'en' }),
    },
    trigger_rules_ka: parts.map(part => part.rule),
    estimated_total_gel: parts.reduce((total, part) => total + part.price_gel, large ? 113 : 103),
    delivery_hours: 48,
  }
}

export function demoAnalytics(question, dashboard) {
  const { devices, kpis, recent_alerts } = dashboard
  const critical = devices.filter(device => device.status === 'critical')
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
      answer_ka: 'ბოლო გაზომვების მიხედვით სენსორებზე ასეთი მაჩვენებლები დაფიქსირდა.',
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
