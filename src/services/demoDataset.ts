import type { Database } from '../types'
import type {
  AvailabilityRuleSpec,
  EngineAssignment,
  EngineBrand,
  EngineEmployee,
  EngineInput,
  EngineProcess,
  HolidayRuleSpec,
  LeaveRuleSpec,
  ProcessRuleSpec,
} from './scheduling'

/** Deterministic UUID helper for repeatable seeding across TypeScript and SQL. */
function demoUuid(prefix: string, num: number): string {
  return `${prefix}-0000-4000-8000-${String(num).padStart(12, '0')}`
}

export const DEMO_IDS = {
  pod: (n: number) => demoUuid('10000000', n),
  employee: (n: number) => demoUuid('20000000', n),
  brand: (n: number) => demoUuid('30000000', n),
  process: (n: number) => demoUuid('40000000', n),
  assignment: (n: number) => demoUuid('50000000', n),
  processRule: (n: number) => demoUuid('60000000', n),
  availability: (n: number) => demoUuid('70000000', n),
  leave: (n: number) => demoUuid('80000000', n),
  holiday: (n: number) => demoUuid('90000000', n),
} as const

export interface DemoDatasetBundle {
  pods: Database['public']['Tables']['pods']['Insert'][]
  employees: Database['public']['Tables']['employees']['Insert'][]
  brands: Database['public']['Tables']['brands']['Insert'][]
  processes: Database['public']['Tables']['processes']['Insert'][]
  processRules: Database['public']['Tables']['process_rules']['Insert'][]
  assignments: Database['public']['Tables']['assignments']['Insert'][]
  availability: Database['public']['Tables']['employee_availability']['Insert'][]
  leaves: Database['public']['Tables']['leave_requests']['Insert'][]
  holidays: Database['public']['Tables']['public_holidays']['Insert'][]
  engineInput: EngineInput
}

interface EmployeeSeedSpec {
  num: number
  code: string
  name: string
  podNum: number
  role: string
  status?: 'active' | 'inactive'
  weeklyOffs: number[]
  preferredWindow?: [string, string]
}

const POD_SPECS = [
  { num: 1, name: 'Pod 1 — Ayurveda & Beauty', leadEmpNum: 1, desc: 'Organic beauty and ayurvedic personal care D2C brands' },
  { num: 2, name: 'Pod 2 — Wellness & Nutrition', leadEmpNum: 2, desc: 'Supplements, wellness tonics, and nutrition D2C brands' },
  { num: 3, name: 'Pod 3 — Fitness & Athleisure', leadEmpNum: 3, desc: 'Activewear, fitness gear, and sports accessories' },
  { num: 4, name: 'Pod 4 — Home & Living', leadEmpNum: 4, desc: 'Home decor, bedding, and kitchenware D2C operations' },
  { num: 5, name: 'Pod 5 — Artisan Foods & Tea', leadEmpNum: 5, desc: 'Specialty teas, honey, spices, and pantry D2C' },
  { num: 6, name: 'Pod 6 — Clean Personal Care', leadEmpNum: 6, desc: 'Natural grooming and dermatology skincare' },
  { num: 7, name: 'Pod 7 — Baby & Mother Care', leadEmpNum: 7, desc: 'Gentle baby care and maternity essentials' },
  { num: 8, name: 'Pod 8 — Craft & Lifestyle', leadEmpNum: 8, desc: 'Handloom home textiles and artisan accessories' },
] as const

const EMPLOYEE_SPECS: readonly EmployeeSeedSpec[] = [
  // 8 Pod Leads
  { num: 1, code: 'DS-101', name: 'Aarav Kulkarni', podNum: 1, role: 'Pod Lead', weeklyOffs: [0], preferredWindow: ['09:00', '18:00'] },
  { num: 2, code: 'DS-102', name: 'Ananya Iyer', podNum: 2, role: 'Pod Lead', weeklyOffs: [0], preferredWindow: ['09:00', '13:00'] },
  { num: 3, code: 'DS-103', name: 'Kabir Malhotra', podNum: 3, role: 'Pod Lead', weeklyOffs: [0], preferredWindow: ['09:00', '18:00'] },
  { num: 4, code: 'DS-104', name: 'Meera Krishnan', podNum: 4, role: 'Pod Lead', weeklyOffs: [0, 6], preferredWindow: ['09:00', '18:00'] },
  { num: 5, code: 'DS-105', name: 'Arjun Reddy', podNum: 5, role: 'Pod Lead', weeklyOffs: [0] },
  { num: 6, code: 'DS-106', name: 'Diya Deshmukh', podNum: 6, role: 'Pod Lead', weeklyOffs: [0, 6] },
  { num: 7, code: 'DS-107', name: 'Vivaan Nair', podNum: 7, role: 'Pod Lead', weeklyOffs: [0] },
  { num: 8, code: 'DS-108', name: 'Ishita Sengupta', podNum: 8, role: 'Pod Lead', weeklyOffs: [0, 6] },

  // 12 Single-Resource Dedicated Brand Specialists (1 each for the 12 single-resource brands)
  { num: 9, code: 'DS-109', name: 'Sneha Joshi', podNum: 1, role: 'Dedicated Brand Specialist', weeklyOffs: [2] }, // KesarGlow (Scenario 1)
  { num: 10, code: 'DS-110', name: 'Aditya Kulkarni', podNum: 1, role: 'Dedicated Brand Specialist', weeklyOffs: [0] },
  { num: 11, code: 'DS-111', name: 'Naina Kapoor', podNum: 5, role: 'Dedicated Brand Specialist', weeklyOffs: [0] },
  { num: 12, code: 'DS-112', name: 'Vikramaditya Patil', podNum: 5, role: 'Dedicated Brand Specialist', weeklyOffs: [1] },
  { num: 13, code: 'DS-113', name: 'Pranav Bansal', podNum: 6, role: 'Dedicated Brand Specialist', weeklyOffs: [0] },
  { num: 14, code: 'DS-114', name: 'Rhea Chatterjee', podNum: 6, role: 'Dedicated Brand Specialist', weeklyOffs: [3] },
  { num: 15, code: 'DS-115', name: 'Devansh Mehta', podNum: 7, role: 'Dedicated Brand Specialist', weeklyOffs: [0] },
  { num: 16, code: 'DS-116', name: 'Pooja Subramanian', podNum: 7, role: 'Dedicated Brand Specialist', weeklyOffs: [4] },
  { num: 17, code: 'DS-117', name: 'Nikhil Tiwari', podNum: 8, role: 'Dedicated Brand Specialist', weeklyOffs: [0] },
  { num: 18, code: 'DS-118', name: 'Shreya Agarwal', podNum: 8, role: 'Dedicated Brand Specialist', weeklyOffs: [5] },
  { num: 19, code: 'DS-119', name: 'Karthik Venkatesh', podNum: 2, role: 'Dedicated Brand Specialist', weeklyOffs: [0] },
  { num: 20, code: 'DS-120', name: 'Aishwarya Hegde', podNum: 5, role: 'Dedicated Brand Specialist', weeklyOffs: [0] },

  // Multi-resource brand specialists (VedicVibe, ShaktiFit, AetherHome)
  { num: 21, code: 'DS-121', name: 'Rohan Verma', podNum: 2, role: 'Senior CX & NDR Specialist', weeklyOffs: [2], preferredWindow: ['09:00', '13:00'] },
  { num: 22, code: 'DS-122', name: 'Kavya Menon', podNum: 2, role: 'Cross-Trained CX & ACC Specialist', weeklyOffs: [4], preferredWindow: ['14:00', '18:00'] },
  { num: 23, code: 'DS-123', name: 'Siddharth Chatterjee', podNum: 3, role: 'Senior CX Specialist', weeklyOffs: [2] },
  { num: 24, code: 'DS-124', name: 'Tanvi Gokhale', podNum: 3, role: 'NDR & Escalations Specialist', weeklyOffs: [5] },
  { num: 25, code: 'DS-125', name: 'Harshvardhan Rao', podNum: 4, role: 'Home Operations Specialist', weeklyOffs: [1] },
  { num: 26, code: 'DS-126', name: 'Kriti Saxena', podNum: 4, role: 'Returns & Retention Specialist', weeklyOffs: [3] },

  // Cross-brand & pod support associates (total 34 employees)
  { num: 27, code: 'DS-127', name: 'Manav Bhatia', podNum: 1, role: 'CX Associate', weeklyOffs: [2, 3] },
  { num: 28, code: 'DS-128', name: 'Anjali Pillai', podNum: 2, role: 'Retention Associate', weeklyOffs: [3, 4] },
  { num: 29, code: 'DS-129', name: 'Yashwant Chauhan', podNum: 3, role: 'Logistics Support Associate', weeklyOffs: [4, 5] },
  { num: 30, code: 'DS-130', name: 'Swati Kulkarni', podNum: 4, role: 'ACC Associate', weeklyOffs: [0, 1] },
  { num: 31, code: 'DS-131', name: 'Omkar Sawant', podNum: 5, role: 'NDR Associate', weeklyOffs: [1, 2] },
  { num: 32, code: 'DS-132', name: 'Pallavi Sharma', podNum: 6, role: 'CX Associate', weeklyOffs: [5, 6] },
  { num: 33, code: 'DS-133', name: 'Tarun Khanna', podNum: 7, role: 'Support Associate', weeklyOffs: [0, 6] },
  { num: 34, code: 'DS-134', name: 'Bhavna Choudhary', podNum: 8, role: 'Support Associate', status: 'inactive', weeklyOffs: [0, 6] },
]

interface BrandSeedSpec {
  num: number
  name: string
  category: string
  podNum: number
  resourceMode: 'single_resource' | 'multi_resource'
}

// 15 fictional Indian D2C brands: 12 single_resource (80.0%) + 3 multi_resource (20.0%)
const BRAND_SPECS: readonly BrandSeedSpec[] = [
  // 12 Single-Resource Brands (80%)
  { num: 1, name: 'KesarGlow Organics', category: 'Ayurvedic Skincare', podNum: 1, resourceMode: 'single_resource' },
  { num: 2, name: 'AyurVeda Essence', category: 'Herbal Haircare', podNum: 1, resourceMode: 'single_resource' },
  { num: 3, name: 'PranaPure Honey', category: 'Raw Honey & Superfoods', podNum: 5, resourceMode: 'single_resource' },
  { num: 4, name: 'ChaiCraft Collective', category: 'Artisan Teas', podNum: 5, resourceMode: 'single_resource' },
  { num: 5, name: 'NeemRoot Grooming', category: 'Men Grooming', podNum: 6, resourceMode: 'single_resource' },
  { num: 6, name: 'LotusMist Skincare', category: 'Clean Beauty', podNum: 6, resourceMode: 'single_resource' },
  { num: 7, name: 'NurturNest Baby', category: 'Baby Care', podNum: 7, resourceMode: 'single_resource' },
  { num: 8, name: 'KiddoCare Naturals', category: 'Kids Nutrition', podNum: 7, resourceMode: 'single_resource' },
  { num: 9, name: 'KalaKriti Looms', category: 'Handloom Textiles', podNum: 8, resourceMode: 'single_resource' },
  { num: 10, name: 'ZariCraft Studio', category: 'Artisan Accessories', podNum: 8, resourceMode: 'single_resource' },
  { num: 11, name: 'Sattvic Snacks', category: 'Healthy Snacks', podNum: 2, resourceMode: 'single_resource' },
  { num: 12, name: 'TerraSpice Pantry', category: 'Single-Origin Spices', podNum: 5, resourceMode: 'single_resource' },

  // 3 Multi-Resource Brands (20%)
  { num: 13, name: 'VedicVibe Botanics', category: 'Supplements & Wellness', podNum: 2, resourceMode: 'multi_resource' },
  { num: 14, name: 'ShaktiFit Gear', category: 'Fitness & Athleisure', podNum: 3, resourceMode: 'multi_resource' },
  { num: 15, name: 'AetherHome Living', category: 'Home & Kitchenware', podNum: 4, resourceMode: 'multi_resource' },
]

/** Build the complete, internally consistent fictional Indian D2C demo dataset. */
export function buildDemoDataset(): DemoDatasetBundle {
  const pods: Database['public']['Tables']['pods']['Insert'][] = POD_SPECS.map(
    (p) => ({
      id: DEMO_IDS.pod(p.num),
      name: p.name,
      description: p.desc,
      lead_employee_id: DEMO_IDS.employee(p.leadEmpNum),
      status: 'active',
    }),
  )

  const employees: Database['public']['Tables']['employees']['Insert'][] =
    EMPLOYEE_SPECS.map((e) => ({
      id: DEMO_IDS.employee(e.num),
      employee_code: e.code,
      full_name: e.name,
      email: `${e.name.toLowerCase().replace(/[^a-z]+/g, '.')}@datasync-demo.in`,
      phone: `+91-98200-${String(10100 + e.num).slice(-5)}`,
      pod_id: DEMO_IDS.pod(e.podNum),
      role_title: e.role,
      status: e.status ?? 'active',
    }))

  const brands: Database['public']['Tables']['brands']['Insert'][] =
    BRAND_SPECS.map((b) => ({
      id: DEMO_IDS.brand(b.num),
      pod_id: DEMO_IDS.pod(b.podNum),
      name: b.name,
      category: b.category,
      resource_mode: b.resourceMode,
      status: 'active',
    }))

  const processes: Database['public']['Tables']['processes']['Insert'][] = []
  const processRules: Database['public']['Tables']['process_rules']['Insert'][] =
    []
  const assignments: Database['public']['Tables']['assignments']['Insert'][] =
    []

  let procCounter = 1
  let ruleCounter = 1
  let asgCounter = 1

  const addProcess = (spec: {
    brandNum: number
    name: string
    processType: 'CS' | 'ACC' | 'NDR' | 'RETENTION' | 'CUSTOM'
    operatingCalendarMode:
      | 'OPERATE_365'
      | 'EXCEPT_HOLIDAYS'
      | 'SUNDAYS_AND_HOLIDAYS_OFF'
    holidayCalendar: string
    description: string
    weekdays: number[]
    minStaffing: number
    shiftStart: string
    shiftEnd: string
  }): number => {
    const pNum = procCounter++
    const processId = DEMO_IDS.process(pNum)
    processes.push({
      id: processId,
      brand_id: DEMO_IDS.brand(spec.brandNum),
      name: spec.name,
      process_type: spec.processType,
      operating_calendar_mode: spec.operatingCalendarMode,
      holiday_calendar: spec.holidayCalendar,
      description: spec.description,
      status: 'active',
    })

    for (const day of spec.weekdays) {
      processRules.push({
        id: DEMO_IDS.processRule(ruleCounter++),
        process_id: processId,
        day_of_week: day,
        specific_date: null,
        is_operating: true,
        minimum_staffing: spec.minStaffing,
        shift_start: spec.shiftStart,
        shift_end: spec.shiftEnd,
        effective_from: '2026-01-01',
        effective_to: null,
      })
    }

    return pNum
  }

  const addAssignment = (spec: {
    empNum: number
    brandNum: number
    procNum: number
    isPrimary: boolean
    weight: number
    effectiveFrom?: string
    effectiveTo?: string | null
  }) => {
    assignments.push({
      id: DEMO_IDS.assignment(asgCounter++),
      employee_id: DEMO_IDS.employee(spec.empNum),
      brand_id: DEMO_IDS.brand(spec.brandNum),
      process_id: DEMO_IDS.process(spec.procNum),
      is_primary: spec.isPrimary,
      allocation_weight: spec.weight,
      effective_from: spec.effectiveFrom ?? '2026-01-01',
      effective_to: spec.effectiveTo ?? null,
      status: 'active',
    })
  }

  // --- Single-Resource Brands 1..12 ---
  // Brand 1 (KesarGlow Organics): Scenario 1 — dedicated employee Sneha Joshi (DS-109)
  // has approved leave 2026-12-18..19 + Tue off while process operates 365 days -> coverage gap!
  const b1Cs = addProcess({
    brandNum: 1,
    name: 'KesarGlow Customer Support',
    processType: 'CS',
    operatingCalendarMode: 'OPERATE_365',
    holidayCalendar: 'INDIA',
    description: '365-day customer support for KesarGlow Organics',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    minStaffing: 1,
    shiftStart: '09:00:00',
    shiftEnd: '18:00:00',
  })
  addAssignment({ empNum: 9, brandNum: 1, procNum: b1Cs, isPrimary: true, weight: 1 })

  // Brands 2..12: each has 1 dedicated specialist (empNums 10..20)
  // Using varied operating calendars so their non-working days align cleanly
  for (let b = 2; b <= 12; b++) {
    const empNum = b + 8 // 10..20
    const empSpec = EMPLOYEE_SPECS.find((e) => e.num === empNum)!
    const operatingWeekdays = [0, 1, 2, 3, 4, 5, 6].filter(
      (d) => !empSpec.weeklyOffs.includes(d),
    )
    const pNum = addProcess({
      brandNum: b,
      name: `${BRAND_SPECS[b - 1].name.split(' ')[0]} Order & CX`,
      processType: b % 3 === 0 ? 'NDR' : b % 2 === 0 ? 'ACC' : 'CS',
      operatingCalendarMode:
        empSpec.weeklyOffs.includes(0)
          ? 'SUNDAYS_AND_HOLIDAYS_OFF'
          : 'EXCEPT_HOLIDAYS',
      holidayCalendar: b % 2 === 0 ? 'INDIA' : 'GLOBAL',
      description: `Primary operations for ${BRAND_SPECS[b - 1].name}`,
      weekdays: operatingWeekdays,
      minStaffing: 1,
      shiftStart: '09:00:00',
      shiftEnd: '18:00:00',
    })
    addAssignment({ empNum, brandNum: b, procNum: pNum, isPrimary: true, weight: 1 })
  }

  // --- Brand 13: VedicVibe Botanics (Multi-Resource, 3 employees, Scenario 2) ---
  // Can maintain 100% coverage even when Ananya Iyer (emp 2) is unavailable!
  const vvCs = addProcess({
    brandNum: 13,
    name: 'VedicVibe CS',
    processType: 'CS',
    operatingCalendarMode: 'EXCEPT_HOLIDAYS',
    holidayCalendar: 'GLOBAL',
    description: 'Morning customer support (shared across 3 staff)',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    minStaffing: 1,
    shiftStart: '09:00:00',
    shiftEnd: '13:00:00',
  })
  const vvNdr = addProcess({
    brandNum: 13,
    name: 'VedicVibe NDR',
    processType: 'NDR',
    operatingCalendarMode: 'EXCEPT_HOLIDAYS',
    holidayCalendar: 'GLOBAL',
    description: 'Morning NDR follow-ups (shared process)',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    minStaffing: 1,
    shiftStart: '09:00:00',
    shiftEnd: '13:00:00',
  })
  const vvAcc = addProcess({
    brandNum: 13,
    name: 'VedicVibe ACC',
    processType: 'ACC',
    operatingCalendarMode: 'EXCEPT_HOLIDAYS',
    holidayCalendar: 'GLOBAL',
    description: 'Afternoon claims & refunds',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    minStaffing: 1,
    shiftStart: '14:00:00',
    shiftEnd: '18:00:00',
  })
  // Shared assignments across emp 2 (Ananya), 21 (Rohan), 22 (Kavya)
  addAssignment({ empNum: 2, brandNum: 13, procNum: vvCs, isPrimary: true, weight: 0.5 })
  addAssignment({ empNum: 2, brandNum: 13, procNum: vvAcc, isPrimary: false, weight: 0.5 })
  addAssignment({ empNum: 21, brandNum: 13, procNum: vvNdr, isPrimary: true, weight: 0.6 })
  addAssignment({ empNum: 21, brandNum: 13, procNum: vvCs, isPrimary: false, weight: 0.4 })
  addAssignment({ empNum: 22, brandNum: 13, procNum: vvAcc, isPrimary: true, weight: 0.5 })
  addAssignment({ empNum: 22, brandNum: 13, procNum: vvCs, isPrimary: false, weight: 0.25 })
  addAssignment({ empNum: 22, brandNum: 13, procNum: vvNdr, isPrimary: false, weight: 0.25 })

  // --- Brand 14: ShaktiFit Gear (Multi-Resource, 3 employees, Scenario 3) ---
  // Has a staffing problem: peak date 2026-12-20 (Sunday) requires 3 on CS + 1 on NDR = 4 simultaneous staff
  // while only 3 employees are assigned (and Kabir has Sunday weekly off)!
  const sfCs = addProcess({
    brandNum: 14,
    name: 'ShaktiFit CS',
    processType: 'CS',
    operatingCalendarMode: 'OPERATE_365',
    holidayCalendar: 'INDIA',
    description: 'High-volume athleisure customer support',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    minStaffing: 2,
    shiftStart: '09:00:00',
    shiftEnd: '18:00:00',
  })
  const sfNdr = addProcess({
    brandNum: 14,
    name: 'ShaktiFit NDR',
    processType: 'NDR',
    operatingCalendarMode: 'OPERATE_365',
    holidayCalendar: 'INDIA',
    description: 'Same-day courier NDR recovery',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    minStaffing: 1,
    shiftStart: '09:00:00',
    shiftEnd: '18:00:00',
  })
  // Peak sale date staffing spike on 2026-12-20
  processRules.push({
    id: DEMO_IDS.processRule(ruleCounter++),
    process_id: DEMO_IDS.process(sfCs),
    day_of_week: null,
    specific_date: '2026-12-20',
    is_operating: true,
    minimum_staffing: 3,
    shift_start: '09:00:00',
    shift_end: '18:00:00',
    effective_from: '2026-12-20',
    effective_to: null,
  })
  addAssignment({ empNum: 3, brandNum: 14, procNum: sfCs, isPrimary: true, weight: 1 })
  addAssignment({ empNum: 23, brandNum: 14, procNum: sfCs, isPrimary: true, weight: 0.6 })
  addAssignment({ empNum: 23, brandNum: 14, procNum: sfNdr, isPrimary: false, weight: 0.4 })
  addAssignment({ empNum: 24, brandNum: 14, procNum: sfNdr, isPrimary: true, weight: 0.7 })
  addAssignment({ empNum: 24, brandNum: 14, procNum: sfCs, isPrimary: false, weight: 0.3 })

  // --- Brand 15: AetherHome Living (Multi-Resource, 3 employees, Scenario 4) ---
  // Demonstrates all 3 DIFFERENT process operating calendars under the SAME brand!
  const ahCs = addProcess({
    brandNum: 15,
    name: 'AetherHome 365 CS',
    processType: 'CS',
    operatingCalendarMode: 'OPERATE_365',
    holidayCalendar: 'GLOBAL',
    description: '365-day operations including Sundays and public holidays',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    minStaffing: 1,
    shiftStart: '09:00:00',
    shiftEnd: '13:00:00',
  })
  const ahAcc = addProcess({
    brandNum: 15,
    name: 'AetherHome Claims (ACC)',
    processType: 'ACC',
    operatingCalendarMode: 'EXCEPT_HOLIDAYS',
    holidayCalendar: 'INDIA',
    description: 'Every day except India & Global public holidays',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    minStaffing: 1,
    shiftStart: '14:00:00',
    shiftEnd: '18:00:00',
  })
  const ahRet = addProcess({
    brandNum: 15,
    name: 'AetherHome Retention',
    processType: 'RETENTION',
    operatingCalendarMode: 'SUNDAYS_AND_HOLIDAYS_OFF',
    holidayCalendar: 'GLOBAL',
    description: 'Sundays and public holidays off',
    weekdays: [1, 2, 3, 4, 5, 6],
    minStaffing: 1,
    shiftStart: '09:00:00',
    shiftEnd: '13:00:00',
  })
  const ahCustom = addProcess({
    brandNum: 15,
    name: 'AetherHome White-Glove Freight',
    processType: 'CUSTOM',
    operatingCalendarMode: 'SUNDAYS_AND_HOLIDAYS_OFF',
    holidayCalendar: 'GLOBAL',
    description: 'Custom bulky furniture delivery desk',
    weekdays: [1, 2, 3, 4, 5],
    minStaffing: 1,
    shiftStart: '14:00:00',
    shiftEnd: '18:00:00',
  })
  addAssignment({ empNum: 4, brandNum: 15, procNum: ahRet, isPrimary: true, weight: 0.5 })
  addAssignment({ empNum: 4, brandNum: 15, procNum: ahCustom, isPrimary: false, weight: 0.5 })
  addAssignment({ empNum: 25, brandNum: 15, procNum: ahCs, isPrimary: true, weight: 0.5 })
  addAssignment({ empNum: 25, brandNum: 15, procNum: ahAcc, isPrimary: false, weight: 0.5 })
  addAssignment({ empNum: 26, brandNum: 15, procNum: ahCs, isPrimary: false, weight: 0.5 })
  addAssignment({ empNum: 26, brandNum: 15, procNum: ahAcc, isPrimary: true, weight: 0.5 })
  addAssignment({ empNum: 26, brandNum: 15, procNum: ahRet, isPrimary: false, weight: 0.5 })

  // Cross-brand assignments for pod support associates (emp 27..33)
  // Working across multiple brands (multi-resource brands 13, 14, 15) as cross-trained floaters
  addAssignment({ empNum: 27, brandNum: 13, procNum: vvCs, isPrimary: false, weight: 0.5 })
  addAssignment({ empNum: 27, brandNum: 15, procNum: ahCs, isPrimary: false, weight: 0.5 })
  addAssignment({ empNum: 28, brandNum: 13, procNum: vvAcc, isPrimary: false, weight: 0.5 })
  addAssignment({ empNum: 28, brandNum: 15, procNum: ahRet, isPrimary: false, weight: 0.5 })
  addAssignment({ empNum: 29, brandNum: 15, procNum: ahCustom, isPrimary: false, weight: 0.5 })
  addAssignment({ empNum: 30, brandNum: 15, procNum: ahAcc, isPrimary: false, weight: 0.5 })

  // --- Employee Availability (Weekly offs, preferences, and date-specific unavailability) ---
  const availability: Database['public']['Tables']['employee_availability']['Insert'][] =
    []
  let avCounter = 1

  for (const emp of EMPLOYEE_SPECS) {
    for (const offDay of emp.weeklyOffs) {
      availability.push({
        id: DEMO_IDS.availability(avCounter++),
        employee_id: DEMO_IDS.employee(emp.num),
        day_of_week: offDay,
        specific_date: null,
        availability_type: 'WEEKLY_OFF',
        is_mandatory: true,
        preferred_start: null,
        preferred_end: null,
        effective_from: '2026-01-01',
        effective_to: null,
        notes: 'Configured weekly off',
      })
    }

    if (emp.preferredWindow) {
      const prefDay = [1, 2, 3, 4, 5].find((d) => !emp.weeklyOffs.includes(d)) ?? 1
      availability.push({
        id: DEMO_IDS.availability(avCounter++),
        employee_id: DEMO_IDS.employee(emp.num),
        day_of_week: prefDay,
        specific_date: null,
        availability_type: 'PREFERRED',
        is_mandatory: false,
        preferred_start: `${emp.preferredWindow[0]}:00`,
        preferred_end: `${emp.preferredWindow[1]}:00`,
        effective_from: '2026-01-01',
        effective_to: null,
        notes: 'Preferred shift window',
      })
    }
  }

  // Date-specific temporary unavailability
  availability.push({
    id: DEMO_IDS.availability(avCounter++),
    employee_id: DEMO_IDS.employee(27),
    day_of_week: null,
    specific_date: '2026-12-22',
    availability_type: 'UNAVAILABLE',
    is_mandatory: true,
    preferred_start: null,
    preferred_end: null,
    effective_from: '2026-12-22',
    effective_to: null,
    notes: 'Family function — unavailable on 2026-12-22',
  })

  // --- Leaves & Approved Comp-Offs ---
  const leaves: Database['public']['Tables']['leave_requests']['Insert'][] = [
    // Approved leave causing single-resource gap on KesarGlow Organics (emp 9)
    {
      id: DEMO_IDS.leave(1),
      employee_id: DEMO_IDS.employee(9),
      leave_type: 'ANNUAL',
      start_date: '2026-12-18',
      end_date: '2026-12-19',
      status: 'approved',
      reason: 'Planned winter family trip',
    },
    // Planned (pending) leave requests
    {
      id: DEMO_IDS.leave(2),
      employee_id: DEMO_IDS.employee(21),
      leave_type: 'CASUAL',
      start_date: '2026-12-29',
      end_date: '2026-12-30',
      status: 'pending',
      reason: 'Planned year-end break',
    },
    {
      id: DEMO_IDS.leave(3),
      employee_id: DEMO_IDS.employee(15),
      leave_type: 'ANNUAL',
      start_date: '2026-12-24',
      end_date: '2026-12-24',
      status: 'pending',
      reason: 'Planned leave request awaiting pod lead approval',
    },
    // Approved Comp-Offs
    {
      id: DEMO_IDS.leave(4),
      employee_id: DEMO_IDS.employee(24),
      leave_type: 'COMP_OFF',
      start_date: '2026-12-12',
      end_date: '2026-12-12',
      status: 'approved',
      reason: 'Comp-off for Black Friday weekend coverage',
    },
    {
      id: DEMO_IDS.leave(5),
      employee_id: DEMO_IDS.employee(28),
      leave_type: 'COMP_OFF',
      start_date: '2026-12-14',
      end_date: '2026-12-14',
      status: 'approved',
      reason: 'Approved comp-off for Sunday peak shift',
    },
  ]

  // --- Public Holidays (GLOBAL, INDIA, US calendars) ---
  const holidays: Database['public']['Tables']['public_holidays']['Insert'][] =
    [
      {
        id: DEMO_IDS.holiday(1),
        name: 'Christmas Day',
        holiday_date: '2026-12-25',
        calendar_name: 'GLOBAL',
        brand_id: null,
        is_mandatory_off: true,
        notes: 'Global public holiday',
      },
      {
        id: DEMO_IDS.holiday(2),
        name: 'Goa Liberation / Regional Bank Holiday',
        holiday_date: '2026-12-19',
        calendar_name: 'INDIA',
        brand_id: null,
        is_mandatory_off: true,
        notes: 'India regional calendar holiday',
      },
      {
        id: DEMO_IDS.holiday(3),
        name: 'Boxing Day Observance',
        holiday_date: '2026-12-26',
        calendar_name: 'GLOBAL',
        brand_id: null,
        is_mandatory_off: false,
        notes: 'Optional observance; skeleton crew allowed',
      },
      {
        id: DEMO_IDS.holiday(4),
        name: 'Republic Day',
        holiday_date: '2027-01-26',
        calendar_name: 'INDIA',
        brand_id: null,
        is_mandatory_off: true,
        notes: 'India national holiday',
      },
    ]

  // Build pure EngineInput representation matching exact database rows
  const engineEmployees: EngineEmployee[] = employees.map((e) => ({
    id: e.id!,
    employeeCode: e.employee_code,
    fullName: e.full_name,
    podId: e.pod_id ?? null,
    status: e.status ?? 'active',
  }))

  const engineBrands: EngineBrand[] = brands.map((b) => ({
    id: b.id!,
    name: b.name,
    podId: b.pod_id ?? null,
    resourceMode: b.resource_mode ?? 'multi_resource',
    status: b.status ?? 'active',
  }))

  const engineProcesses: EngineProcess[] = processes.map((p) => ({
    id: p.id!,
    brandId: p.brand_id,
    name: p.name,
    processType: p.process_type ?? 'CUSTOM',
    operatingCalendarMode: p.operating_calendar_mode ?? 'EXCEPT_HOLIDAYS',
    holidayCalendar: p.holiday_calendar ?? 'GLOBAL',
    status: p.status ?? 'active',
  }))

  const engineProcessRules: ProcessRuleSpec[] = processRules.map((r) => ({
    id: r.id!,
    processId: r.process_id,
    dayOfWeek: r.day_of_week ?? null,
    specificDate: r.specific_date ?? null,
    isOperating: r.is_operating ?? true,
    minimumStaffing: r.minimum_staffing ?? 1,
    shiftStart: r.shift_start ?? null,
    shiftEnd: r.shift_end ?? null,
    effectiveFrom: r.effective_from ?? '2026-01-01',
    effectiveTo: r.effective_to ?? null,
  }))

  const engineAssignments: EngineAssignment[] = assignments.map((a) => ({
    id: a.id!,
    employeeId: a.employee_id,
    brandId: a.brand_id,
    processId: a.process_id,
    isPrimary: a.is_primary ?? false,
    allocationWeight: Number(a.allocation_weight ?? 1),
    effectiveFrom: a.effective_from ?? '2026-01-01',
    effectiveTo: a.effective_to ?? null,
    status: a.status ?? 'active',
  }))

  const engineAvailability: AvailabilityRuleSpec[] = availability.map((av) => ({
    id: av.id!,
    employeeId: av.employee_id,
    dayOfWeek: av.day_of_week ?? null,
    specificDate: av.specific_date ?? null,
    availabilityType: av.availability_type ?? 'AVAILABLE',
    isMandatory: av.is_mandatory ?? true,
    preferredStart: av.preferred_start ?? null,
    preferredEnd: av.preferred_end ?? null,
    effectiveFrom: av.effective_from ?? '2026-01-01',
    effectiveTo: av.effective_to ?? null,
    notes: av.notes ?? null,
  }))

  const engineLeaves: LeaveRuleSpec[] = leaves.map((lv) => ({
    id: lv.id!,
    employeeId: lv.employee_id,
    leaveType: lv.leave_type,
    startDate: lv.start_date,
    endDate: lv.end_date,
    status: lv.status ?? 'pending',
  }))

  const engineHolidays: HolidayRuleSpec[] = holidays.map((h) => ({
    id: h.id!,
    name: h.name,
    date: h.holiday_date,
    calendarName: h.calendar_name ?? 'GLOBAL',
    brandId: h.brand_id ?? null,
    isMandatoryOff: h.is_mandatory_off ?? true,
  }))

  return {
    pods,
    employees,
    brands,
    processes,
    processRules,
    assignments,
    availability,
    leaves,
    holidays,
    engineInput: {
      rosterId: 'demo-2026-12',
      year: 2026,
      month: 12,
      employees: engineEmployees,
      brands: engineBrands,
      processes: engineProcesses,
      processRules: engineProcessRules,
      assignments: engineAssignments,
      availabilityRules: engineAvailability,
      leaves: engineLeaves,
      holidays: engineHolidays,
    },
  }
}

function sqlVal(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'number') return String(value)
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return `'${value.replaceAll("'", "''")}'`
}

/**
 * Generate an idempotent, non-destructive SQL seed script matching buildDemoDataset().
 */
export function buildDemoSeedSql(): string {
  const d = buildDemoDataset()
  const lines: string[] = [
    '-- DataSync Realistic Fictional Indian D2C Demo Seed',
    '-- Safe & repeatable: uses deterministic UUIDs and ON CONFLICT DO NOTHING.',
    '-- Never deletes or truncates existing rows.',
    '',
    'BEGIN;',
    '',
    '-- 1. Pods (inserted without lead_employee_id first to satisfy circular FK)',
    'INSERT INTO public.pods (id, name, description, lead_employee_id, status)',
    'VALUES',
    d.pods
      .map(
        (p, idx) =>
          `  (${sqlVal(p.id)}, ${sqlVal(p.name)}, ${sqlVal(p.description)}, NULL, ${sqlVal(p.status ?? 'active')})${idx === d.pods.length - 1 ? '' : ','}`,
      )
      .join('\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    '-- 2. Employees (34 fictional Indian operations staff)',
    'INSERT INTO public.employees (id, employee_code, full_name, email, phone, pod_id, role_title, status)',
    'VALUES',
    d.employees
      .map(
        (e, idx) =>
          `  (${sqlVal(e.id)}, ${sqlVal(e.employee_code)}, ${sqlVal(e.full_name)}, ${sqlVal(e.email)}, ${sqlVal(e.phone)}, ${sqlVal(e.pod_id)}, ${sqlVal(e.role_title)}, ${sqlVal(e.status ?? 'active')})${idx === d.employees.length - 1 ? '' : ','}`,
      )
      .join('\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    '-- 3. Assign Pod Leads',
    ...d.pods.map(
      (p) =>
        `UPDATE public.pods SET lead_employee_id = ${sqlVal(p.lead_employee_id)} WHERE id = ${sqlVal(p.id)} AND lead_employee_id IS NULL;`,
    ),
    '',
    '-- 4. Brands (15 D2C brands: 12 single-resource = 80%, 3 multi-resource = 20%)',
    'INSERT INTO public.brands (id, pod_id, name, category, resource_mode, status)',
    'VALUES',
    d.brands
      .map(
        (b, idx) =>
          `  (${sqlVal(b.id)}, ${sqlVal(b.pod_id)}, ${sqlVal(b.name)}, ${sqlVal(b.category)}, ${sqlVal(b.resource_mode)}, ${sqlVal(b.status ?? 'active')})${idx === d.brands.length - 1 ? '' : ','}`,
      )
      .join('\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    '-- 5. Processes (CS, ACC, NDR, RETENTION, CUSTOM with varied calendars)',
    'INSERT INTO public.processes (id, brand_id, name, process_type, operating_calendar_mode, holiday_calendar, description, status)',
    'VALUES',
    d.processes
      .map(
        (p, idx) =>
          `  (${sqlVal(p.id)}, ${sqlVal(p.brand_id)}, ${sqlVal(p.name)}, ${sqlVal(p.process_type)}, ${sqlVal(p.operating_calendar_mode)}, ${sqlVal(p.holiday_calendar)}, ${sqlVal(p.description)}, ${sqlVal(p.status ?? 'active')})${idx === d.processes.length - 1 ? '' : ','}`,
      )
      .join('\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    '-- 6. Process Operating & Minimum Staffing Rules',
    'INSERT INTO public.process_rules (id, process_id, day_of_week, specific_date, is_operating, minimum_staffing, shift_start, shift_end, effective_from, effective_to)',
    'VALUES',
    d.processRules
      .map(
        (r, idx) =>
          `  (${sqlVal(r.id)}, ${sqlVal(r.process_id)}, ${sqlVal(r.day_of_week)}, ${sqlVal(r.specific_date)}, ${sqlVal(r.is_operating)}, ${sqlVal(r.minimum_staffing)}, ${sqlVal(r.shift_start)}, ${sqlVal(r.shift_end)}, ${sqlVal(r.effective_from)}, ${sqlVal(r.effective_to)})${idx === d.processRules.length - 1 ? '' : ','}`,
      )
      .join('\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    '-- 7. Assignments',
    'INSERT INTO public.assignments (id, employee_id, brand_id, process_id, is_primary, allocation_weight, effective_from, effective_to, status)',
    'VALUES',
    d.assignments
      .map(
        (a, idx) =>
          `  (${sqlVal(a.id)}, ${sqlVal(a.employee_id)}, ${sqlVal(a.brand_id)}, ${sqlVal(a.process_id)}, ${sqlVal(a.is_primary)}, ${sqlVal(a.allocation_weight)}, ${sqlVal(a.effective_from)}, ${sqlVal(a.effective_to)}, ${sqlVal(a.status ?? 'active')})${idx === d.assignments.length - 1 ? '' : ','}`,
      )
      .join('\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    '-- 8. Employee Availability, Weekly Offs & Preferences',
    'INSERT INTO public.employee_availability (id, employee_id, day_of_week, specific_date, availability_type, is_mandatory, preferred_start, preferred_end, effective_from, effective_to, notes)',
    'VALUES',
    d.availability
      .map(
        (av, idx) =>
          `  (${sqlVal(av.id)}, ${sqlVal(av.employee_id)}, ${sqlVal(av.day_of_week)}, ${sqlVal(av.specific_date)}, ${sqlVal(av.availability_type)}, ${sqlVal(av.is_mandatory)}, ${sqlVal(av.preferred_start)}, ${sqlVal(av.preferred_end)}, ${sqlVal(av.effective_from)}, ${sqlVal(av.effective_to)}, ${sqlVal(av.notes)})${idx === d.availability.length - 1 ? '' : ','}`,
      )
      .join('\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    '-- 9. Leave & Comp-Off Requests',
    'INSERT INTO public.leave_requests (id, employee_id, leave_type, start_date, end_date, status, reason)',
    'VALUES',
    d.leaves
      .map(
        (lv, idx) =>
          `  (${sqlVal(lv.id)}, ${sqlVal(lv.employee_id)}, ${sqlVal(lv.leave_type)}, ${sqlVal(lv.start_date)}, ${sqlVal(lv.end_date)}, ${sqlVal(lv.status)}, ${sqlVal(lv.reason)})${idx === d.leaves.length - 1 ? '' : ','}`,
      )
      .join('\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    '-- 10. Public Holidays',
    'INSERT INTO public.public_holidays (id, name, holiday_date, calendar_name, brand_id, is_mandatory_off, notes)',
    'VALUES',
    d.holidays
      .map(
        (h, idx) =>
          `  (${sqlVal(h.id)}, ${sqlVal(h.name)}, ${sqlVal(h.holiday_date)}, ${sqlVal(h.calendar_name)}, ${sqlVal(h.brand_id)}, ${sqlVal(h.is_mandatory_off)}, ${sqlVal(h.notes)})${idx === d.holidays.length - 1 ? '' : ','}`,
      )
      .join('\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    'COMMIT;',
    '',
  ]

  return lines.join('\n')
}
