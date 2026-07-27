import {
  Activity,
  BarChart3,
  BookOpenText,
  Boxes,
  CalendarRange,
  CircleGauge,
  Database,
  FileText,
  FlaskConical,
  Landmark,
  SearchCode,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  shortLabel: string
  icon: LucideIcon
  description: string
}

export const navItems: NavItem[] = [
  {
    to: '/overview',
    label: 'Executive Overview',
    shortLabel: 'Overview',
    icon: CircleGauge,
    description: 'Verdict, regimes, and ranked snapshot',
  },
  {
    to: '/scores',
    label: 'Priced-In Score',
    shortLabel: 'Score',
    icon: BarChart3,
    description: 'Explainable premium decomposition',
  },
  {
    to: '/regimes',
    label: 'Market Regimes',
    shortLabel: 'Regimes',
    icon: CalendarRange,
    description: 'Pre-COVID and post-2022 comparison',
  },
  {
    to: '/events',
    label: 'Event Lab',
    shortLabel: 'Events',
    icon: FlaskConical,
    description: 'Trading-day abnormal-return studies',
  },
  {
    to: '/derivatives',
    label: 'Derivative Diagnostics',
    shortLabel: 'Derivatives',
    icon: Activity,
    description: 'Log-price velocity and acceleration',
  },
  {
    to: '/budget-backlog',
    label: 'Budget & Backlog',
    shortLabel: 'Budget',
    icon: Landmark,
    description: 'NATO spending and contractor support',
  },
  {
    to: '/valuation',
    label: 'Historical Valuation',
    shortLabel: 'Valuation',
    icon: BookOpenText,
    description: 'Statement-derived multiple proxies',
  },
  {
    to: '/custom-research',
    label: 'Custom Ticker',
    shortLabel: 'Custom',
    icon: SearchCode,
    description: 'One-company research report',
  },
  {
    to: '/scenarios',
    label: 'Scenario Studio',
    shortLabel: 'Scenarios',
    icon: Boxes,
    description: 'Transparent return sensitivity',
  },
  {
    to: '/data-quality',
    label: 'Data Quality',
    shortLabel: 'Quality',
    icon: Database,
    description: 'Coverage, sources, and calculation runs',
  },
  {
    to: '/memo',
    label: 'Memo & Export',
    shortLabel: 'Memo',
    icon: FileText,
    description: 'Current-filter research memo',
  },
]
