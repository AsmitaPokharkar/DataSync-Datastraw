import type { CoverageChartDatum } from '../components/charts/CoverageBarChart'

export interface PreviewEmployee {
  id: string
  employeeCode: string
  fullName: string
  email: string
  podName: string
  roleTitle: string
  primaryBrand: string
  weeklyOffs: string
  status: 'active' | 'inactive'
}

export interface PreviewPod {
  id: string
  name: string
  leadName: string
  brandCount: number
  memberCount: number
  coverageRate: string
  status: 'active' | 'inactive'
}

export interface PreviewBrand {
  id: string
  name: string
  category: string
  podName: string
  resourceMode: 'single-resource' | 'multi-resource'
  activeProcesses: number
  assignedStaff: number
  status: 'active' | 'inactive'
}

export interface PreviewProcess {
  id: string
  brandName: string
  name: string
  operatingDays: string
  shiftWindow: string
  minimumStaffing: number
  assignedStaffing: number
  status: 'active' | 'inactive'
}

export interface PreviewAssignment {
  id: string
  employeeName: string
  brandName: string
  processName: string
  allocationType: 'Primary' | 'Cross-Trained'
  effectiveFrom: string
  status: 'active' | 'pending'
}

export interface PreviewAvailability {
  id: string
  employeeName: string
  podName: string
  weeklyOffs: string
  preferredShift: string
  crossBrandEligible: boolean
  notes: string
}

export interface PreviewLeave {
  id: string
  employeeName: string
  leaveType: 'Annual' | 'Sick' | 'Comp-Off' | 'Casual'
  dateRange: string
  days: number
  impactedBrand: string
  status: 'approved' | 'pending' | 'rejected'
}

export interface PreviewHoliday {
  id: string
  name: string
  date: string
  scope: string
  mandatoryOff: boolean
  impactedProcesses: number
}

export interface PreviewRosterRow {
  id: string
  employeeName: string
  podName: string
  primaryBrand: string
  days: readonly string[]
}

export interface PreviewConflict {
  id: string
  severity: 'error' | 'warning'
  type: string
  date: string
  subject: string
  explanation: string
  resolutionHint: string
}

export const PREVIEW_PODS: readonly PreviewPod[] = [
  {
    id: 'pod-1',
    name: 'Beauty & Personal Care Pod',
    leadName: 'Ananya Rao',
    brandCount: 2,
    memberCount: 14,
    coverageRate: '96%',
    status: 'active',
  },
  {
    id: 'pod-2',
    name: 'Activewear & Gear Pod',
    leadName: 'Marcus Chen',
    brandCount: 1,
    memberCount: 11,
    coverageRate: '92%',
    status: 'active',
  },
  {
    id: 'pod-3',
    name: 'Home & Wellness Pod',
    leadName: 'Priya Nair',
    brandCount: 1,
    memberCount: 9,
    coverageRate: '89%',
    status: 'active',
  },
]

export const PREVIEW_BRANDS: readonly PreviewBrand[] = [
  {
    id: 'brand-1',
    name: 'Velora Skincare',
    category: 'D2C Beauty',
    podName: 'Beauty & Personal Care Pod',
    resourceMode: 'multi-resource',
    activeProcesses: 3,
    assignedStaff: 11,
    status: 'active',
  },
  {
    id: 'brand-2',
    name: 'Solis Nutrition',
    category: 'Supplements',
    podName: 'Beauty & Personal Care Pod',
    resourceMode: 'single-resource',
    activeProcesses: 2,
    assignedStaff: 4,
    status: 'active',
  },
  {
    id: 'brand-3',
    name: 'Kinetix Gear',
    category: 'Fitness & Apparel',
    podName: 'Activewear & Gear Pod',
    resourceMode: 'multi-resource',
    activeProcesses: 3,
    assignedStaff: 11,
    status: 'active',
  },
  {
    id: 'brand-4',
    name: 'Hearth & Loom',
    category: 'Home Goods',
    podName: 'Home & Wellness Pod',
    resourceMode: 'multi-resource',
    activeProcesses: 2,
    assignedStaff: 8,
    status: 'active',
  },
]

export const PREVIEW_PROCESSES: readonly PreviewProcess[] = [
  {
    id: 'proc-1',
    brandName: 'Velora Skincare',
    name: 'Order & CX Support',
    operatingDays: 'Mon – Sun',
    shiftWindow: '08:00 – 20:00',
    minimumStaffing: 5,
    assignedStaffing: 5,
    status: 'active',
  },
  {
    id: 'proc-2',
    brandName: 'Velora Skincare',
    name: 'Returns & Damaged Claims',
    operatingDays: 'Mon – Sat',
    shiftWindow: '09:00 – 18:00',
    minimumStaffing: 3,
    assignedStaffing: 3,
    status: 'active',
  },
  {
    id: 'proc-3',
    brandName: 'Kinetix Gear',
    name: 'Live Chat & Sizing Help',
    operatingDays: 'Mon – Sun',
    shiftWindow: '09:00 – 21:00',
    minimumStaffing: 4,
    assignedStaffing: 3,
    status: 'active',
  },
  {
    id: 'proc-4',
    brandName: 'Hearth & Loom',
    name: 'Freight & Delivery Desk',
    operatingDays: 'Mon – Fri',
    shiftWindow: '09:00 – 18:00',
    minimumStaffing: 3,
    assignedStaffing: 3,
    status: 'active',
  },
  {
    id: 'proc-5',
    brandName: 'Solis Nutrition',
    name: 'Subscription Concierge',
    operatingDays: 'Mon – Sat',
    shiftWindow: '10:00 – 19:00',
    minimumStaffing: 2,
    assignedStaffing: 2,
    status: 'active',
  },
]

export const PREVIEW_EMPLOYEES: readonly PreviewEmployee[] = [
  {
    id: 'emp-1',
    employeeCode: 'DS-101',
    fullName: 'Ananya Rao',
    email: 'ananya.rao@datasync.internal',
    podName: 'Beauty & Personal Care Pod',
    roleTitle: 'Pod Lead',
    primaryBrand: 'Velora Skincare',
    weeklyOffs: 'Sat, Sun',
    status: 'active',
  },
  {
    id: 'emp-2',
    employeeCode: 'DS-102',
    fullName: 'Rohan Mehta',
    email: 'rohan.mehta@datasync.internal',
    podName: 'Beauty & Personal Care Pod',
    roleTitle: 'Senior CX Specialist',
    primaryBrand: 'Velora Skincare',
    weeklyOffs: 'Sun, Mon',
    status: 'active',
  },
  {
    id: 'emp-3',
    employeeCode: 'DS-103',
    fullName: 'Marcus Chen',
    email: 'marcus.chen@datasync.internal',
    podName: 'Activewear & Gear Pod',
    roleTitle: 'Pod Lead',
    primaryBrand: 'Kinetix Gear',
    weeklyOffs: 'Sat, Sun',
    status: 'active',
  },
  {
    id: 'emp-4',
    employeeCode: 'DS-104',
    fullName: 'Elena Vance',
    email: 'elena.vance@datasync.internal',
    podName: 'Activewear & Gear Pod',
    roleTitle: 'CX Associate',
    primaryBrand: 'Kinetix Gear',
    weeklyOffs: 'Tue, Wed',
    status: 'active',
  },
  {
    id: 'emp-5',
    employeeCode: 'DS-105',
    fullName: 'Priya Nair',
    email: 'priya.nair@datasync.internal',
    podName: 'Home & Wellness Pod',
    roleTitle: 'Pod Lead',
    primaryBrand: 'Hearth & Loom',
    weeklyOffs: 'Sat, Sun',
    status: 'active',
  },
  {
    id: 'emp-6',
    employeeCode: 'DS-106',
    fullName: 'Daniel Brooks',
    email: 'daniel.brooks@datasync.internal',
    podName: 'Beauty & Personal Care Pod',
    roleTitle: 'Subscription Specialist',
    primaryBrand: 'Solis Nutrition',
    weeklyOffs: 'Sun, Thu',
    status: 'inactive',
  },
]

export const PREVIEW_ASSIGNMENTS: readonly PreviewAssignment[] = [
  {
    id: 'asg-1',
    employeeName: 'Ananya Rao',
    brandName: 'Velora Skincare',
    processName: 'Order & CX Support',
    allocationType: 'Primary',
    effectiveFrom: '2026-01-01',
    status: 'active',
  },
  {
    id: 'asg-2',
    employeeName: 'Rohan Mehta',
    brandName: 'Velora Skincare',
    processName: 'Returns & Damaged Claims',
    allocationType: 'Primary',
    effectiveFrom: '2026-03-15',
    status: 'active',
  },
  {
    id: 'asg-3',
    employeeName: 'Rohan Mehta',
    brandName: 'Solis Nutrition',
    processName: 'Subscription Concierge',
    allocationType: 'Cross-Trained',
    effectiveFrom: '2026-07-01',
    status: 'active',
  },
  {
    id: 'asg-4',
    employeeName: 'Elena Vance',
    brandName: 'Kinetix Gear',
    processName: 'Live Chat & Sizing Help',
    allocationType: 'Primary',
    effectiveFrom: '2026-02-01',
    status: 'active',
  },
  {
    id: 'asg-5',
    employeeName: 'Priya Nair',
    brandName: 'Hearth & Loom',
    processName: 'Freight & Delivery Desk',
    allocationType: 'Primary',
    effectiveFrom: '2026-01-10',
    status: 'active',
  },
]

export const PREVIEW_AVAILABILITY: readonly PreviewAvailability[] = [
  {
    id: 'av-1',
    employeeName: 'Ananya Rao',
    podName: 'Beauty & Personal Care Pod',
    weeklyOffs: 'Saturday, Sunday',
    preferredShift: '09:00 – 18:00',
    crossBrandEligible: true,
    notes: 'Backup coverage for Solis escalations',
  },
  {
    id: 'av-2',
    employeeName: 'Rohan Mehta',
    podName: 'Beauty & Personal Care Pod',
    weeklyOffs: 'Sunday, Monday',
    preferredShift: '10:00 – 19:00',
    crossBrandEligible: true,
    notes: 'Prefers late morning starts',
  },
  {
    id: 'av-3',
    employeeName: 'Elena Vance',
    podName: 'Activewear & Gear Pod',
    weeklyOffs: 'Tuesday, Wednesday',
    preferredShift: '12:00 – 21:00',
    crossBrandEligible: false,
    notes: 'Dedicated weekend peak coverage',
  },
  {
    id: 'av-4',
    employeeName: 'Priya Nair',
    podName: 'Home & Wellness Pod',
    weeklyOffs: 'Saturday, Sunday',
    preferredShift: '09:00 – 18:00',
    crossBrandEligible: true,
    notes: 'Weekday freight desk priority',
  },
]

export const PREVIEW_LEAVES: readonly PreviewLeave[] = [
  {
    id: 'lv-1',
    employeeName: 'Elena Vance',
    leaveType: 'Annual',
    dateRange: '2026-12-18 to 2026-12-20',
    days: 3,
    impactedBrand: 'Kinetix Gear',
    status: 'approved',
  },
  {
    id: 'lv-2',
    employeeName: 'Rohan Mehta',
    leaveType: 'Comp-Off',
    dateRange: '2026-12-22',
    days: 1,
    impactedBrand: 'Velora Skincare',
    status: 'pending',
  },
  {
    id: 'lv-3',
    employeeName: 'Priya Nair',
    leaveType: 'Casual',
    dateRange: '2026-12-28 to 2026-12-29',
    days: 2,
    impactedBrand: 'Hearth & Loom',
    status: 'pending',
  },
  {
    id: 'lv-4',
    employeeName: 'Daniel Brooks',
    leaveType: 'Sick',
    dateRange: '2026-12-09',
    days: 1,
    impactedBrand: 'Solis Nutrition',
    status: 'approved',
  },
]

export const PREVIEW_HOLIDAYS: readonly PreviewHoliday[] = [
  {
    id: 'hol-1',
    name: 'Christmas Day',
    date: '2026-12-25',
    scope: 'All D2C Brands',
    mandatoryOff: true,
    impactedProcesses: 10,
  },
  {
    id: 'hol-2',
    name: 'Boxing Day Peak Skeleton',
    date: '2026-12-26',
    scope: 'Velora Skincare, Kinetix Gear',
    mandatoryOff: false,
    impactedProcesses: 4,
  },
  {
    id: 'hol-3',
    name: 'New Year Eve Early Close',
    date: '2026-12-31',
    scope: 'Hearth & Loom',
    mandatoryOff: false,
    impactedProcesses: 2,
  },
]

export const PREVIEW_ROSTER_DAYS = [
  'Mon 14',
  'Tue 15',
  'Wed 16',
  'Thu 17',
  'Fri 18',
  'Sat 19',
  'Sun 20',
] as const

export const PREVIEW_ROSTER_ROWS: readonly PreviewRosterRow[] = [
  {
    id: 'rr-1',
    employeeName: 'Ananya Rao',
    podName: 'Beauty & Personal Care',
    primaryBrand: 'Velora Skincare',
    days: ['09–18', '09–18', '09–18', '09–18', '09–18', 'OFF', 'OFF'],
  },
  {
    id: 'rr-2',
    employeeName: 'Rohan Mehta',
    podName: 'Beauty & Personal Care',
    primaryBrand: 'Velora / Solis',
    days: ['OFF', '10–19', '10–19', '10–19', '10–19', '10–19', 'OFF'],
  },
  {
    id: 'rr-3',
    employeeName: 'Marcus Chen',
    podName: 'Activewear & Gear',
    primaryBrand: 'Kinetix Gear',
    days: ['09–18', '09–18', '09–18', '09–18', '09–18', 'OFF', 'OFF'],
  },
  {
    id: 'rr-4',
    employeeName: 'Elena Vance',
    podName: 'Activewear & Gear',
    primaryBrand: 'Kinetix Gear',
    days: ['12–21', 'OFF', 'OFF', '12–21', 'LEAVE', 'LEAVE', 'LEAVE'],
  },
  {
    id: 'rr-5',
    employeeName: 'Priya Nair',
    podName: 'Home & Wellness',
    primaryBrand: 'Hearth & Loom',
    days: ['09–18', '09–18', '09–18', '09–18', '09–18', 'OFF', 'OFF'],
  },
]

export const PREVIEW_CONFLICTS: readonly PreviewConflict[] = [
  {
    id: 'conf-1',
    severity: 'error',
    type: 'Coverage Gap',
    date: '2026-12-18',
    subject: 'Kinetix Gear · Live Chat & Sizing Help',
    explanation:
      'Assigned staffing is 3/4 because Elena Vance is on approved annual leave.',
    resolutionHint:
      'Assign a cross-trained specialist from Beauty & Personal Care Pod or adjust shift overlap.',
  },
  {
    id: 'conf-2',
    severity: 'error',
    type: 'Overlapping Shift',
    date: '2026-12-19',
    subject: 'Rohan Mehta (Velora Skincare & Solis Nutrition)',
    explanation:
      'Two manual preview entries overlap between 14:00 and 18:00 on the same date.',
    resolutionHint:
      'Split shift window or keep only one process allocation for 2026-12-19.',
  },
  {
    id: 'conf-3',
    severity: 'warning',
    type: 'Preference Warning',
    date: '2026-12-21',
    subject: 'Rohan Mehta · Preferred Start Time',
    explanation:
      'Scheduled 08:00 start falls outside preferred 10:00–19:00 availability window.',
    resolutionHint:
      'Non-blocking preference warning; swap morning shift with an early-shift associate if possible.',
  },
]

export const PREVIEW_COVERAGE_CHART: readonly CoverageChartDatum[] = [
  { label: 'Velora CX', required: 5, assigned: 5 },
  { label: 'Velora QC', required: 3, assigned: 3 },
  { label: 'Kinetix Chat', required: 4, assigned: 3 },
  { label: 'Hearth Freight', required: 3, assigned: 3 },
  { label: 'Solis VIP', required: 2, assigned: 2 },
]
