import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '../components/layout/AppLayout'
import { AssignmentsPage } from '../features/assignments/AssignmentsPage'
import { LoginPage } from '../features/auth/LoginPage'
import { ProtectedRoute } from '../features/auth/ProtectedRoute'
import { AvailabilityPage } from '../features/availability/AvailabilityPage'
import { BrandsPage } from '../features/brands/BrandsPage'
import { ConflictsPage } from '../features/conflicts/ConflictsPage'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { EmployeeProfilePage } from '../features/employees/EmployeeProfilePage'
import { EmployeesPage } from '../features/employees/EmployeesPage'
import { HolidaysPage } from '../features/holidays/HolidaysPage'
import { LeavesPage } from '../features/leaves/LeavesPage'
import { PodsPage } from '../features/pods/PodsPage'
import { ProcessesPage } from '../features/processes/ProcessesPage'
import { RosterPage } from '../features/roster/RosterPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/employees" element={<EmployeesPage />} />
          <Route path="/employees/:id" element={<EmployeeProfilePage />} />
          <Route path="/pods" element={<PodsPage />} />
          <Route path="/brands" element={<BrandsPage />} />
          <Route path="/processes" element={<ProcessesPage />} />
          <Route path="/assignments" element={<AssignmentsPage />} />
          <Route path="/availability" element={<AvailabilityPage />} />
          <Route path="/leaves" element={<LeavesPage />} />
          <Route path="/holidays" element={<HolidaysPage />} />
          <Route path="/roster" element={<RosterPage />} />
          <Route path="/conflicts" element={<ConflictsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
