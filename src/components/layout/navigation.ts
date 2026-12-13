import type { LucideIcon } from 'lucide-react'
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Clock,
  Layers,
  LayoutDashboard,
  Users,
  Workflow,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  subtitle: string
  icon: LucideIcon
  end?: boolean
  badge?: string
}

export interface NavSection {
  title: string
  items: readonly NavItem[]
}

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    title: 'Overview',
    items: [
      {
        to: '/',
        label: 'Dashboard',
        subtitle: 'Operations & coverage overview',
        icon: LayoutDashboard,
        end: true,
      },
    ],
  },
  {
    title: 'Organization & Workforce',
    items: [
      {
        to: '/employees',
        label: 'Employees',
        subtitle: 'Rostered workforce directory',
        icon: Users,
      },
      {
        to: '/pods',
        label: 'Pods',
        subtitle: 'Operational pod groupings',
        icon: Layers,
      },
      {
        to: '/brands',
        label: 'Brands',
        subtitle: 'D2C brand accounts & modes',
        icon: Building2,
      },
      {
        to: '/processes',
        label: 'Processes',
        subtitle: 'Operating calendars & staffing rules',
        icon: Workflow,
      },
      {
        to: '/assignments',
        label: 'Assignments',
        subtitle: 'Cross-brand employee eligibility',
        icon: Briefcase,
      },
    ],
  },
  {
    title: 'Time Off & Availability',
    items: [
      {
        to: '/availability',
        label: 'Availability',
        subtitle: 'Weekly offs & shift preferences',
        icon: Clock,
      },
      {
        to: '/leaves',
        label: 'Leaves',
        subtitle: 'Leave & comp-off requests',
        icon: CalendarOff,
      },
      {
        to: '/holidays',
        label: 'Holidays',
        subtitle: 'Public & brand holiday calendar',
        icon: CalendarDays,
      },
    ],
  },
  {
    title: 'Roster & Validation',
    items: [
      {
        to: '/roster',
        label: 'Monthly Roster',
        subtitle: 'Schedule grid & change simulation',
        icon: CalendarCheck,
      },
      {
        to: '/conflicts',
        label: 'Conflicts',
        subtitle: 'Overlaps & coverage gaps',
        icon: AlertTriangle,
      },
    ],
  },
]

export function findActiveNavItem(pathname: string): NavItem {
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (item.end ? pathname === item.to : pathname.startsWith(item.to)) {
        return item
      }
    }
  }
  return NAV_SECTIONS[0].items[0]
}
