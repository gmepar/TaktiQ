// Sample data for the role dashboards: one cement plant watched by the five TaktiQ devices.
// Three assets (cyclone-01, reducer-02, packaging-03) take their status and readings from the live feed.

export const statuses = {
  alarm: 'განგაში',
  warning: 'გაფრთხილება',
  running: 'მუშაობს',
  stopped: 'გაჩერებულია',
  offline: 'კავშირი არ არის',
}
export const fromLive = { critical: 'alarm', warning: 'warning', normal: 'running' }

// x / y are in the plant map's 1000 × 520 drawing units
export const assets = [
  { id: 'crusher', name: 'სამსხვრეველა', part: 'ძრავის საკისარი', device: 'Motor', sensor: 'TQ-M-0107', x: 125, y: 410, status: 'running', temp: 47, vib: 1.4, hours: 3412, crit: 2, insights: 0 },
  { id: 'conveyor', name: 'კონვეიერი #1', part: 'ამძრავი ძრავი', device: 'Power', sensor: 'TQ-P-0021', x: 270, y: 355, status: 'running', temp: 41, vib: 0.9, hours: 4120, crit: 3, insights: 0 },
  { id: 'compressor', name: 'კომპრესორი', part: 'ძრავი და ფილტრი', device: 'Motor', sensor: 'TQ-M-0115', x: 270, y: 255, status: 'stopped', temp: 22, vib: 0, hours: 6488, crit: 2, insights: 1 },
  { id: 'raw-mill', name: 'ნედლეულის წისქვილი', part: 'რედუქტორი', device: 'Motor', sensor: 'TQ-M-0122', x: 390, y: 262, status: 'running', temp: 55, vib: 1.7, hours: 5212, crit: 1, insights: 0 },
  { id: 'id-fan', name: 'ID ვენტილატორი', part: 'საკისარი, ძრავის მხარე', device: 'Motor', sensor: 'TQ-M-0142', x: 425, y: 105, status: 'warning', temp: 63, vib: 3.1, hours: 5678, crit: 1, insights: 2 },
  { id: 'mcc', name: 'ელექტროკარადა MCC-2', part: '6 დენის ზონდი', device: 'Power', sensor: 'TQ-P-0009', x: 405, y: 412, status: 'running', temp: 31, vib: 0, hours: 8760, crit: 2, insights: 0 },
  { id: 'cyclone-01', name: 'ციკლონი #1', part: 'კონუსის კედელი', device: 'Thermo', sensor: 'TQ-T-0031', x: 525, y: 105, status: 'running', temp: 58, vib: 2.4, hours: 7020, crit: 1, insights: 1, live: true },
  { id: 'cyclone-02', name: 'ციკლონი #2', part: 'გარსი', device: 'Thermo', sensor: 'TQ-T-0032', x: 525, y: 195, status: 'running', temp: 61, vib: 2.2, hours: 7020, crit: 1, insights: 0 },
  { id: 'kiln', name: 'მბრუნავი ღუმელი', part: 'გარსი, ზონა 3', device: 'Thermo', sensor: 'TQ-T-0040', x: 685, y: 267, status: 'running', temp: 286, vib: 0.8, hours: 7344, crit: 1, insights: 0 },
  { id: 'cooler', name: 'კლინკერის მაცივარი', part: 'ვენტილატორის საკისარი', device: 'Motor', sensor: 'TQ-M-0150', x: 855, y: 270, status: 'warning', temp: 58, vib: 2.6, hours: 6930, crit: 1, insights: 1 },
  { id: 'reducer-02', name: 'რედუქტორი #2', part: 'ცემენტის წისქვილის რედუქტორი', device: 'Motor', sensor: 'TQ-M-0161', x: 615, y: 405, status: 'running', temp: 59, vib: 2.4, hours: 5904, crit: 1, insights: 0, live: true },
  { id: 'dust', name: 'მტვრის ზონა', part: 'ჰაერი, PM10', device: 'Air', sensor: 'TQ-A-0004', x: 672, y: 445, status: 'running', temp: 27, vib: 0, hours: 8760, crit: 3, insights: 0 },
  { id: 'cement-mill', name: 'ცემენტის წისქვილი', part: 'მთავარი ძრავი', device: 'Power', sensor: 'TQ-P-0012', x: 735, y: 400, status: 'running', temp: 52, vib: 1.6, hours: 5904, crit: 1, insights: 0 },
  { id: 'silo-1', name: 'სილოსი #1', part: 'დონე, რადარი', device: 'Bridge', sensor: 'TQ-B-0003', x: 830, y: 395, status: 'running', temp: 18, vib: 0, hours: 8760, crit: 3, insights: 0 },
  { id: 'silo-2', name: 'სილოსი #2', part: 'დონე, რადარი', device: 'Bridge', sensor: 'TQ-B-0004', x: 892, y: 395, status: 'offline', temp: null, vib: 0, hours: 8760, crit: 3, insights: 0 },
  { id: 'packaging-03', name: 'შეფუთვის ხაზი', part: 'ტომრების მანქანა', device: 'Power', sensor: 'TQ-P-0030', x: 885, y: 472, status: 'running', temp: 48, vib: 1.5, hours: 4380, crit: 2, insights: 0, live: true },
]

// Plant manager
export const managerStats = [
  { label: 'ხელმისაწვდომობა, დეკემბერი', value: '94,6%', change: '+1,8 პ.პ. ნოემბერთან', good: true },
  { label: 'დანაკარგი, დეკემბერი', value: '18 420 ₾', change: '3 150 ₾-ით ნაკლები ნოემბერთან', good: true },
  { label: 'აცილებული ზარალი', value: '41 600 ₾', change: '3 დახურული მოვლენა', good: true },
  { label: 'ღია სამუშაოები', value: '7', change: '2 ვადაგადაცილებული', good: false },
]
export const losses = [
  { name: 'ციკლონი #1', reason: 'ჩაკეტვა, 4 გაჩერება', value: 6380 },
  { name: 'ID ვენტილატორი', reason: 'შემცირებული სიჩქარე', value: 4120 },
  { name: 'კომპრესორი', reason: 'გეგმის გარეშე გაჩერება', value: 3260 },
  { name: 'შეფუთვის ხაზი', reason: 'მიკროგაჩერებები', value: 2410 },
  { name: 'ნედლეულის წისქვილი', reason: 'ნედლეულის ნაკლებობა', value: 1450 },
  { name: 'სხვა', reason: '6 დანადგარი', value: 810 },
]
export const savings = [
  { name: 'ID ვენტილატორი', what: 'საკისრის ცვეთა 3 კვირით ადრე შენიშნა', hours: 24, value: 24000 },
  { name: 'ციკლონი #1', what: 'ჩაკეტვა 40 წუთით ადრე გამოჩნდა', hours: 12, value: 12400 },
  { name: 'კომპრესორი', what: 'შეზეთვის ნაკლებობა დროზე შენიშნა', hours: 6, value: 5200 },
]

// Reliability engineer: ID fan bearing
function random(seed) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
const days = ['30 ნოე', '1 დეკ', '2 დეკ', '3 დეკ', '4 დეკ', '5 დეკ', '6 დეკ', '7 დეკ', '8 დეკ', '9 დეკ', '10 დეკ', '11 დეკ', '12 დეკ', '13 დეკ']
const healthKeys = [93, 91, 89, 87, 76, 73, 70, 64, 61, 57, 53, 58, 52, 46]
export const insights = [
  { day: '4 დეკ', label: 'პიკის ზრდა' },
  { day: '7 დეკ', label: 'ხმაურის ფონი გაიზარდა' },
  { day: '10 დეკ', label: 'შეზეთვის რჩევა' },
]
export const health = (() => {
  const r = random(7)
  const rows = []
  healthKeys.forEach((value, i) => {
    const next = healthKeys[i + 1] ?? value
    for (let q = 0; q < (i === healthKeys.length - 1 ? 1 : 4); q++) {
      const v = value + (next - value) * q / 4 + (r() - .5) * 3
      rows.push({ t: days[i] + (q ? ' ' + String(q * 6).padStart(2, '0') + ':00' : ''), day: days[i], health: Math.round(v * 10) / 10 })
    }
  })
  return rows
})()
export const spectrum = (() => {
  const r = random(11)
  const rows = []
  for (let f = 0; f <= 6000; f += 20) {
    let a = .0015 + r() * .0022
    if (f >= 2000 && f <= 3000) a += .004 + (r() > .55 ? r() * .024 : r() * .006)
    else if (f > 3400 && f < 4800) a += r() * (r() > .8 ? .011 : .004)
    if (f < 120 && f % 40 === 0) a += .006
    rows.push({ f, a: Math.round(a * 10000) / 10000 })
  }
  return rows
})()
export const bands = [
  { name: 'ღვედი', range: '0–50 ჰც' },
  { name: 'კონსტრუქცია', range: '20–100 ჰც' },
  { name: 'საკისარი, გვიანი ეტაპი', range: '200–500 ჰც' },
  { name: 'შეზეთვა', range: '500 ჰც – 10 კჰც', hit: true },
  { name: 'საკისარი, ადრეული ეტაპი', range: '2–6 კჰც', hit: true },
]
export const lifecycle = [
  { when: '4 დეკ, 09:12', kind: 'alarm', title: 'განგაში: ვიბრაციის პიკი გაიზარდა', who: 'TaktiQ Motor · TQ-M-0142' },
  { when: '7 დეკ, 14:30', kind: 'ai', title: 'AI დიაგნოზი: შიდა რგოლის ცვეთა, ადრეული ეტაპი', who: 'სიხშირე 2–3 კჰც, 9-ჯერ ნორმაზე მეტი' },
  { when: '9 დეკ, 10:05', kind: 'check', title: 'დათვალიერება: ხმაური დადასტურდა', who: 'გ. ბერიძე, მექანიკოსი' },
  { when: '10 დეკ, 08:40', kind: 'done', title: 'სამუშაო 49/031: შეზეთვა შესრულდა', who: 'ჯანმრთელობა 53% → 58%' },
  { when: '19 დეკ, 06:00', kind: 'plan', title: 'დაგეგმილია: საკისრის შეცვლა გეგმიურ გაჩერებაზე', who: 'სამუშაო 49/044 · 6 საათი' },
]

// Maintenance engineer
export const today = [
  { time: '09:00–09:30', title: 'შეზეთვა', asset: 'ID ვენტილატორი', state: 'done' },
  { time: '11:00–11:15', title: 'ძრავის დათვალიერება', asset: 'ნედლეულის წისქვილი', state: 'done' },
  { time: '15:00–15:15', title: 'დისბალანსის შემოწმება', asset: 'კლინკერის მაცივარი', state: 'next' },
  { time: '15:30–16:30', title: 'ფილტრის შეცვლა', asset: 'კომპრესორი', state: 'planned' },
  { time: '17:00–17:20', title: 'კავშირის შემოწმება', asset: 'სილოსი #2', state: 'planned' },
]
// hours from 12 Dec 00:00; the chart shows 72 hours
export const now = 38.5
export const orders = [
  { title: 'საკისრის შემოწმება', asset: 'ID ვენტილატორი', start: 6, end: 13, state: 'done' },
  { title: 'ციკლონის გაწმენდა', asset: 'ციკლონი #1', start: 18, end: 26, state: 'done' },
  { title: 'დისბალანსის შემოწმება', asset: 'კლინკერის მაცივარი', start: 27, end: 39, state: 'late' },
  { title: 'შეზეთვა', asset: 'ID ვენტილატორი', start: 33, end: 34.5, state: 'done' },
  { title: 'ტემპერატურის ანალიზი', asset: 'მბრუნავი ღუმელი', start: 34, end: 46, state: 'active' },
  { title: 'ფილტრის შეცვლა', asset: 'კომპრესორი', start: 39.5, end: 40.5, state: 'planned' },
  { title: 'სენსორის შემოწმება', asset: 'სილოსი #2', start: 41, end: 44, state: 'planned' },
  { title: 'საკისრის შეცვლის მომზადება', asset: 'ID ვენტილატორი', start: 54, end: 66, state: 'planned' },
]
export const ganttDays = ['12 დეკ, შაბათი', '13 დეკ, კვირა', '14 დეკ, ორშაბათი']
export const advice = {
  asset: 'კლინკერის მაცივარი',
  finding: 'ვიბრაცია ბრუნვის სიხშირეზე (1×) კვირაში 38%-ით გაიზარდა. ყველაზე სავარაუდოა დისბალანსი.',
  steps: [
    'გააჩერეთ ვენტილატორი და შეამოწმეთ ფრთებზე მიკრული კლინკერი',
    'მოიჭირეთ საძირკვლის ჭანჭიკები, 4 ცალი',
    'ჩართეთ და გაზომეთ ვიბრაცია: ნორმა 1,8 g-მდე',
  ],
}
export const cycles = [
  { asset: 'კომპრესორი', task: 'ფილტრის შეცვლა', every: 500, used: 488, next: 'დღეს' },
  { asset: 'ნედლეულის წისქვილი', task: 'შეზეთვა', every: 250, used: 212, next: '15 დეკ' },
  { asset: 'ცემენტის წისქვილი', task: 'ზეთის შეცვლა', every: 2000, used: 1740, next: '24 დეკ' },
  { asset: 'კონვეიერი #1', task: 'ღვედის დაჭიმვა', every: 1000, used: 610, next: '2 იან' },
]

// Shift lead (manufacturing engineer)
export const oee = { value: 71.1, availability: 88, performance: 86, quality: 94 }
export const shiftStats = [
  { label: 'გამოშვება, A ცვლა', value: '312 ტ', change: 'გეგმა 336 ტ' },
  { label: 'გაჩერებები დღეს', value: '4', change: '3 ციკლონზე' },
  { label: 'გაჩერების დრო დღეს', value: '2 სთ 25 წთ', change: '35 წთ-ით მეტი გუშინდელზე', bad: true },
]
export const output = [
  ['06', 41], ['07', 43], ['08', 42], ['09', 40], ['10', 14], ['11', 31], ['12', 42], ['13', 44], ['14', 39],
].map(([h, t]) => ({ h: h + ':00', t, plan: 42 }))
export const reasons = [
  { name: 'ციკლონის ჩაკეტვა', minutes: 85 },
  { name: 'ნედლეულის ნაკლებობა', minutes: 30 },
  { name: 'გეგმიური მოვლა', minutes: 15 },
  { name: 'ძაბვის ვარდნა', minutes: 10 },
  { name: 'მიზეზი არ არის მითითებული', minutes: 5, open: true },
]
export const shifts = [
  { name: 'C ცვლა', time: 'გუშინ 22:00–06:00', tons: 298, stops: 2, oee: 72 },
  { name: 'A ცვლა', time: '06:00–14:00', tons: 312, stops: 3, oee: 74 },
  { name: 'B ცვლა', time: '14:00-დან, მიმდინარე', tons: 21, stops: 1, oee: 69, current: true },
]
export const chat = [
  { time: '10:02', who: 'ლ. ჯაფარიძე', role: 'ოპერატორი', text: 'ციკლონი #1 ისევ იჭედება, ხაზს ვაჩერებ', tag: 'alarm' },
  { time: '10:03', who: 'TaktiQ', role: 'სისტემა', text: 'ჩაკეტვა დადასტურდა: ვიბრაცია 6,8 g. დანაკარგი ≈ 850 ₾ საათში', bot: true },
  { time: '10:41', who: 'გ. ბერიძე', role: 'მექანიკოსი', text: 'კონუსი გაწმენდილია, ვრთავთ', tag: 'running' },
  { time: '13:20', who: 'ნ. კაპანაძე', role: 'ცვლის უფროსი', text: 'B ცვლას: ქაღალდის ტომრები 2 საათში თავდება, საწყობს ვუთხარი' },
]
