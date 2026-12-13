export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type DbEntityStatus = 'active' | 'inactive'
export type DbBrandResourceMode = 'single_resource' | 'multi_resource'
export type DbProcessType = 'CS' | 'ACC' | 'NDR' | 'RETENTION' | 'CUSTOM'
export type DbOperatingCalendarMode =
  | 'OPERATE_365'
  | 'EXCEPT_HOLIDAYS'
  | 'SUNDAYS_AND_HOLIDAYS_OFF'
export type DbAvailabilityType =
  | 'AVAILABLE'
  | 'WEEKLY_OFF'
  | 'UNAVAILABLE'
  | 'PREFERRED'
export type DbLeaveType =
  | 'ANNUAL'
  | 'SICK'
  | 'CASUAL'
  | 'COMP_OFF'
  | 'UNPAID'
export type DbLeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'
export type DbRosterMonthStatus = 'draft' | 'validated' | 'published' | 'archived'
export type DbRosterEntryStatus =
  | 'WORKING'
  | 'WEEKLY_OFF'
  | 'LEAVE'
  | 'COMP_OFF'
  | 'PUBLIC_HOLIDAY'
  | 'NOT_REQUIRED'
export type DbRosterEntrySource = 'generated' | 'manual'
export type DbConflictSeverity = 'error' | 'warning'
export type DbConflictType =
  | 'overlap'
  | 'on_leave'
  | 'weekly_off'
  | 'public_holiday'
  | 'unavailable'
  | 'process_closed'
  | 'coverage_gap'
  | 'preference_violation'
export type DbConflictResolutionStatus = 'open' | 'acknowledged' | 'resolved'

export interface Database {
  public: {
    Tables: {
      pods: {
        Row: {
          id: string
          name: string
          description: string | null
          lead_employee_id: string | null
          status: DbEntityStatus
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          lead_employee_id?: string | null
          status?: DbEntityStatus
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          lead_employee_id?: string | null
          status?: DbEntityStatus
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'pods_lead_employee_id_fkey'
            columns: ['lead_employee_id']
            isOneToOne: false
            referencedRelation: 'employees'
            referencedColumns: ['id']
          },
        ]
      }
      employees: {
        Row: {
          id: string
          employee_code: string
          full_name: string
          email: string
          phone: string | null
          pod_id: string | null
          role_title: string
          status: DbEntityStatus
          auth_user_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          employee_code: string
          full_name: string
          email: string
          phone?: string | null
          pod_id?: string | null
          role_title: string
          status?: DbEntityStatus
          auth_user_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          employee_code?: string
          full_name?: string
          email?: string
          phone?: string | null
          pod_id?: string | null
          role_title?: string
          status?: DbEntityStatus
          auth_user_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'employees_pod_id_fkey'
            columns: ['pod_id']
            isOneToOne: false
            referencedRelation: 'pods'
            referencedColumns: ['id']
          },
        ]
      }
      brands: {
        Row: {
          id: string
          pod_id: string | null
          name: string
          category: string | null
          resource_mode: DbBrandResourceMode
          status: DbEntityStatus
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          pod_id?: string | null
          name: string
          category?: string | null
          resource_mode?: DbBrandResourceMode
          status?: DbEntityStatus
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          pod_id?: string | null
          name?: string
          category?: string | null
          resource_mode?: DbBrandResourceMode
          status?: DbEntityStatus
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'brands_pod_id_fkey'
            columns: ['pod_id']
            isOneToOne: false
            referencedRelation: 'pods'
            referencedColumns: ['id']
          },
        ]
      }
      processes: {
        Row: {
          id: string
          brand_id: string
          name: string
          process_type: DbProcessType
          operating_calendar_mode: DbOperatingCalendarMode
          holiday_calendar: string
          description: string | null
          status: DbEntityStatus
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          brand_id: string
          name: string
          process_type?: DbProcessType
          operating_calendar_mode?: DbOperatingCalendarMode
          holiday_calendar?: string
          description?: string | null
          status?: DbEntityStatus
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          brand_id?: string
          name?: string
          process_type?: DbProcessType
          operating_calendar_mode?: DbOperatingCalendarMode
          holiday_calendar?: string
          description?: string | null
          status?: DbEntityStatus
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'processes_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'brands'
            referencedColumns: ['id']
          },
        ]
      }
      assignments: {
        Row: {
          id: string
          employee_id: string
          brand_id: string
          process_id: string
          is_primary: boolean
          allocation_weight: number
          effective_from: string
          effective_to: string | null
          status: DbEntityStatus
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          employee_id: string
          brand_id: string
          process_id: string
          is_primary?: boolean
          allocation_weight?: number
          effective_from?: string
          effective_to?: string | null
          status?: DbEntityStatus
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          employee_id?: string
          brand_id?: string
          process_id?: string
          is_primary?: boolean
          allocation_weight?: number
          effective_from?: string
          effective_to?: string | null
          status?: DbEntityStatus
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'assignments_employee_id_fkey'
            columns: ['employee_id']
            isOneToOne: false
            referencedRelation: 'employees'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'assignments_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'brands'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'assignments_process_id_fkey'
            columns: ['process_id']
            isOneToOne: false
            referencedRelation: 'processes'
            referencedColumns: ['id']
          },
        ]
      }
      process_rules: {
        Row: {
          id: string
          process_id: string
          day_of_week: number | null
          specific_date: string | null
          is_operating: boolean
          minimum_staffing: number
          shift_start: string | null
          shift_end: string | null
          effective_from: string
          effective_to: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          process_id: string
          day_of_week?: number | null
          specific_date?: string | null
          is_operating?: boolean
          minimum_staffing?: number
          shift_start?: string | null
          shift_end?: string | null
          effective_from?: string
          effective_to?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          process_id?: string
          day_of_week?: number | null
          specific_date?: string | null
          is_operating?: boolean
          minimum_staffing?: number
          shift_start?: string | null
          shift_end?: string | null
          effective_from?: string
          effective_to?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'process_rules_process_id_fkey'
            columns: ['process_id']
            isOneToOne: false
            referencedRelation: 'processes'
            referencedColumns: ['id']
          },
        ]
      }
      employee_availability: {
        Row: {
          id: string
          employee_id: string
          day_of_week: number | null
          specific_date: string | null
          availability_type: DbAvailabilityType
          is_mandatory: boolean
          preferred_start: string | null
          preferred_end: string | null
          effective_from: string
          effective_to: string | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          employee_id: string
          day_of_week?: number | null
          specific_date?: string | null
          availability_type?: DbAvailabilityType
          is_mandatory?: boolean
          preferred_start?: string | null
          preferred_end?: string | null
          effective_from?: string
          effective_to?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          employee_id?: string
          day_of_week?: number | null
          specific_date?: string | null
          availability_type?: DbAvailabilityType
          is_mandatory?: boolean
          preferred_start?: string | null
          preferred_end?: string | null
          effective_from?: string
          effective_to?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'employee_availability_employee_id_fkey'
            columns: ['employee_id']
            isOneToOne: false
            referencedRelation: 'employees'
            referencedColumns: ['id']
          },
        ]
      }
      leave_requests: {
        Row: {
          id: string
          employee_id: string
          leave_type: DbLeaveType
          start_date: string
          end_date: string
          status: DbLeaveStatus
          reason: string | null
          reviewed_by: string | null
          reviewed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          employee_id: string
          leave_type: DbLeaveType
          start_date: string
          end_date: string
          status?: DbLeaveStatus
          reason?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          employee_id?: string
          leave_type?: DbLeaveType
          start_date?: string
          end_date?: string
          status?: DbLeaveStatus
          reason?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'leave_requests_employee_id_fkey'
            columns: ['employee_id']
            isOneToOne: false
            referencedRelation: 'employees'
            referencedColumns: ['id']
          },
        ]
      }
      public_holidays: {
        Row: {
          id: string
          name: string
          holiday_date: string
          calendar_name: string
          brand_id: string | null
          is_mandatory_off: boolean
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          holiday_date: string
          calendar_name?: string
          brand_id?: string | null
          is_mandatory_off?: boolean
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          holiday_date?: string
          calendar_name?: string
          brand_id?: string | null
          is_mandatory_off?: boolean
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'public_holidays_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'brands'
            referencedColumns: ['id']
          },
        ]
      }
      roster_months: {
        Row: {
          id: string
          roster_year: number
          roster_month: number
          status: DbRosterMonthStatus
          generated_by: string | null
          published_by: string | null
          published_at: string | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          roster_year: number
          roster_month: number
          status?: DbRosterMonthStatus
          generated_by?: string | null
          published_by?: string | null
          published_at?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          roster_year?: number
          roster_month?: number
          status?: DbRosterMonthStatus
          generated_by?: string | null
          published_by?: string | null
          published_at?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      roster_entries: {
        Row: {
          id: string
          roster_month_id: string
          roster_date: string
          employee_id: string
          brand_id: string | null
          process_id: string | null
          roster_status: DbRosterEntryStatus
          shift_start: string | null
          shift_end: string | null
          source: DbRosterEntrySource
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          roster_month_id: string
          roster_date: string
          employee_id: string
          brand_id?: string | null
          process_id?: string | null
          roster_status: DbRosterEntryStatus
          shift_start?: string | null
          shift_end?: string | null
          source?: DbRosterEntrySource
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          roster_month_id?: string
          roster_date?: string
          employee_id?: string
          brand_id?: string | null
          process_id?: string | null
          roster_status?: DbRosterEntryStatus
          shift_start?: string | null
          shift_end?: string | null
          source?: DbRosterEntrySource
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'roster_entries_roster_month_id_fkey'
            columns: ['roster_month_id']
            isOneToOne: false
            referencedRelation: 'roster_months'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'roster_entries_employee_id_fkey'
            columns: ['employee_id']
            isOneToOne: false
            referencedRelation: 'employees'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'roster_entries_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'brands'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'roster_entries_process_id_fkey'
            columns: ['process_id']
            isOneToOne: false
            referencedRelation: 'processes'
            referencedColumns: ['id']
          },
        ]
      }
      conflict_reports: {
        Row: {
          id: string
          roster_month_id: string
          conflict_date: string
          severity: DbConflictSeverity
          conflict_type: DbConflictType
          employee_id: string | null
          brand_id: string | null
          process_id: string | null
          roster_entry_id: string | null
          message: string
          resolution_status: DbConflictResolutionStatus
          resolved_by: string | null
          resolved_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          roster_month_id: string
          conflict_date: string
          severity: DbConflictSeverity
          conflict_type: DbConflictType
          employee_id?: string | null
          brand_id?: string | null
          process_id?: string | null
          roster_entry_id?: string | null
          message: string
          resolution_status?: DbConflictResolutionStatus
          resolved_by?: string | null
          resolved_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          roster_month_id?: string
          conflict_date?: string
          severity?: DbConflictSeverity
          conflict_type?: DbConflictType
          employee_id?: string | null
          brand_id?: string | null
          process_id?: string | null
          roster_entry_id?: string | null
          message?: string
          resolution_status?: DbConflictResolutionStatus
          resolved_by?: string | null
          resolved_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'conflict_reports_roster_month_id_fkey'
            columns: ['roster_month_id']
            isOneToOne: false
            referencedRelation: 'roster_months'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'conflict_reports_employee_id_fkey'
            columns: ['employee_id']
            isOneToOne: false
            referencedRelation: 'employees'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'conflict_reports_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'brands'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'conflict_reports_process_id_fkey'
            columns: ['process_id']
            isOneToOne: false
            referencedRelation: 'processes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'conflict_reports_roster_entry_id_fkey'
            columns: ['roster_entry_id']
            isOneToOne: false
            referencedRelation: 'roster_entries'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}

export type TableName = keyof Database['public']['Tables']
export type TableRow<T extends TableName> = Database['public']['Tables'][T]['Row']
export type TableInsert<T extends TableName> =
  Database['public']['Tables'][T]['Insert']
export type TableUpdate<T extends TableName> =
  Database['public']['Tables'][T]['Update']
