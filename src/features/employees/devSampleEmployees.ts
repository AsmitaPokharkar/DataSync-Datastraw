import type {
  EmployeeMutationInput,
  PodOption,
} from '../../services/employeeService'

/**
 * Separate development-only sample dataset for seeding or automated tests.
 * Never injected into production UI tables as fake persisted records.
 */
export const DEV_SAMPLE_PODS: readonly PodOption[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'Beauty & Personal Care Pod',
    status: 'active',
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    name: 'Activewear & Gear Pod',
    status: 'active',
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    name: 'Home & Wellness Pod',
    status: 'active',
  },
]

export const DEV_SAMPLE_EMPLOYEES: readonly EmployeeMutationInput[] = [
  {
    employeeCode: 'DS-101',
    fullName: 'Ananya Rao',
    email: 'ananya.rao@datasync.internal',
    phone: '+1-555-0101',
    podId: '11111111-1111-4111-8111-111111111101',
    roleTitle: 'Pod Lead',
    status: 'active',
  },
  {
    employeeCode: 'DS-102',
    fullName: 'Rohan Mehta',
    email: 'rohan.mehta@datasync.internal',
    phone: '+1-555-0102',
    podId: '11111111-1111-4111-8111-111111111101',
    roleTitle: 'Senior CX Specialist',
    status: 'active',
  },
  {
    employeeCode: 'DS-103',
    fullName: 'Marcus Chen',
    email: 'marcus.chen@datasync.internal',
    phone: '+1-555-0103',
    podId: '11111111-1111-4111-8111-111111111102',
    roleTitle: 'Pod Lead',
    status: 'active',
  },
  {
    employeeCode: 'DS-104',
    fullName: 'Elena Vance',
    email: 'elena.vance@datasync.internal',
    phone: '+1-555-0104',
    podId: '11111111-1111-4111-8111-111111111102',
    roleTitle: 'CX Associate',
    status: 'active',
  },
  {
    employeeCode: 'DS-105',
    fullName: 'Priya Nair',
    email: 'priya.nair@datasync.internal',
    phone: '+1-555-0105',
    podId: '11111111-1111-4111-8111-111111111103',
    roleTitle: 'Pod Lead',
    status: 'active',
  },
  {
    employeeCode: 'DS-106',
    fullName: 'Daniel Brooks',
    email: 'daniel.brooks@datasync.internal',
    phone: '+1-555-0106',
    podId: '11111111-1111-4111-8111-111111111101',
    roleTitle: 'Subscription Specialist',
    status: 'inactive',
  },
]
