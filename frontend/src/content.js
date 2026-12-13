import { ChartNoAxesCombined, ShieldAlert, TrendingUp, Wallet } from 'lucide-react'

export const scenarios = [
  { title: 'ყველაზე დიდი რისკი დღეს', mode: 'analytics', icon: ShieldAlert,
    card: 'რომელი დანადგარია ყველაზე დიდ რისკში დღეს?',
    prompt: 'რომელი დანადგარია ყველაზე დიდ რისკში დღეს?' },
  { title: 'გაჩერების ზარალის შემცირება', mode: 'analytics', icon: Wallet,
    card: 'როგორ შევამციროთ გაჩერების ფინანსური ზარალი?',
    prompt: 'როგორ შევამციროთ გაჩერების ფინანსური ზარალი?' },
  { title: 'სად გვაქვს ყველაზე მეტი დანაკარგი?', mode: 'analytics', icon: ChartNoAxesCombined,
    card: 'სად გვაქვს ყველაზე მეტი დანაკარგი?',
    prompt: 'სად გვაქვს ყველაზე მეტი დანაკარგი?' },
  { title: 'თვითღირებულების ზრდის მიზეზები', mode: 'analytics', icon: TrendingUp,
    card: 'რა ზრდის პროდუქციის თვითღირებულებას?',
    prompt: 'რა შეიძლება იწვევდეს პროდუქციის თვითღირებულების ზრდას? გააანალიზე გაჩერებები და დანაკარგები.' },
]

export function gel(amount) {
  return Number(amount).toLocaleString('ka-GE', { maximumFractionDigits: 2 }) + ' ₾'
}

export function localized(text) {
  return text.replaceAll('dB', 'დბ')
}
