import { ChartNoAxesCombined, CircleGauge, Cpu, PackageCheck, TrendingUp, Wind } from 'lucide-react'

export const scenarios = [
  { title: 'ცემენტის ციკლონის სენსორი', mode: 'builder', icon: Wind, color: 'orange',
    card: 'შექმენი სენსორი ცემენტის ციკლონისთვის',
    prompt: 'შექმენი ცემენტის ციკლონზე გარედან დასამაგრებელი სენსორი ვიბრაციის, ხმაურისა და ტემპერატურის გასაზომად.' },
  { title: 'კვების ხაზის აღრიცხვა', mode: 'builder', icon: PackageCheck, color: 'violet',
    card: 'დაგეგმე პროდუქციის აღრიცხვა კვების ხაზზე',
    prompt: 'შემიქმენი სენსორი კვების საწარმოს შესაფუთ ხაზზე პროდუქციის დასათვლელად და გაჩერების დასაფიქსირებლად.' },
  { title: 'სად გვაქვს ყველაზე მეტი დანაკარგი?', mode: 'analytics', icon: ChartNoAxesCombined, color: 'blue',
    card: 'სად გვაქვს ყველაზე მეტი დანაკარგი?',
    prompt: 'სად გვაქვს ყველაზე მეტი დანაკარგი?' },
  { title: 'თვითღირებულების ზრდის მიზეზები', mode: 'analytics', icon: TrendingUp, color: 'green',
    card: 'რა ზრდის პროდუქციის თვითღირებულებას?',
    prompt: 'რა შეიძლება იწვევდეს პროდუქციის თვითღირებულების ზრდას? გააანალიზე გაჩერებები და დანაკარგები.' },
]

export const panels = [
  { id: 'dashboard', title: 'ლაივ დეშბორდი', icon: CircleGauge },
  { id: 'studio', title: 'ჰარდვეარის სტუდია', icon: Cpu },
]

export function detectMode(text) {
  return /სენსორ|ჰარდვეარ|მოწყობილობ|აპარატ|დანადგარისთვის|ციკლონ|კორპუს|დაბეჭდ|sensor|hardware|esp32|cyclone/i.test(text)
    ? 'builder' : 'analytics'
}

export function gel(amount) {
  return Number(amount).toLocaleString('ka-GE', { maximumFractionDigits: 2 }) + ' ₾'
}

export function localized(text) {
  return text.replaceAll('dB', 'დბ')
}
