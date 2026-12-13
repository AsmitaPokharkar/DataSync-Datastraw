import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Database, ServiceResult } from '../types'
import { formatDatabaseError, unwrapSingleRelation } from './supabaseErrors'

export interface PublicHolidayRecord {
  id: string
  name: string
  holidayDate: string
  calendarName: string
  brandId: string | null
  brandName: string | null
  isMandatoryOff: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface PublicHolidayMutationInput {
  name: string
  holidayDate: string
  calendarName: string
  brandId: string | null
  isMandatoryOff: boolean
  notes: string | null
}

interface RawHolidayRow {
  id: string
  name: string
  holiday_date: string
  calendar_name: string
  brand_id: string | null
  is_mandatory_off: boolean
  notes: string | null
  created_at: string
  updated_at: string
  brands?: { id: string; name: string } | { id: string; name: string }[] | null
}

const HOLIDAY_SELECT =
  'id, name, holiday_date, calendar_name, brand_id, is_mandatory_off, notes, created_at, updated_at, brands:brand_id (id, name)'

function mapHolidayRow(row: RawHolidayRow): PublicHolidayRecord {
  const brand = unwrapSingleRelation(row.brands)
  return {
    id: row.id,
    name: row.name,
    holidayDate: row.holiday_date,
    calendarName: row.calendar_name,
    brandId: row.brand_id,
    brandName: brand?.name ?? null,
    isMandatoryOff: row.is_mandatory_off,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** List all public holidays across calendars and brands. */
export async function listPublicHolidays(
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<PublicHolidayRecord[]>> {
  const { data, error } = await client
    .from('public_holidays')
    .select(HOLIDAY_SELECT)
    .order('holiday_date', { ascending: true })

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to load public holidays.'),
    }
  }

  return {
    data: ((data ?? []) as RawHolidayRow[]).map(mapHolidayRow),
    error: null,
  }
}

/** Create a new public holiday in Supabase. */
export async function createPublicHoliday(
  input: PublicHolidayMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<PublicHolidayRecord>> {
  const { data, error } = await client
    .from('public_holidays')
    .insert({
      name: input.name,
      holiday_date: input.holidayDate,
      calendar_name: input.calendarName,
      brand_id: input.brandId,
      is_mandatory_off: input.isMandatoryOff,
      notes: input.notes,
    })
    .select(HOLIDAY_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to create public holiday.', {
        idx_public_holidays_calendar_global_unique:
          'A holiday with this name and date already exists in that calendar.',
        idx_public_holidays_brand_unique:
          'A holiday for that brand on this date already exists.',
      }),
    }
  }

  return {
    data: mapHolidayRow(data as RawHolidayRow),
    error: null,
  }
}

/** Edit an existing public holiday in Supabase. */
export async function updatePublicHoliday(
  holidayId: string,
  input: PublicHolidayMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<PublicHolidayRecord>> {
  const { data, error } = await client
    .from('public_holidays')
    .update({
      name: input.name,
      holiday_date: input.holidayDate,
      calendar_name: input.calendarName,
      brand_id: input.brandId,
      is_mandatory_off: input.isMandatoryOff,
      notes: input.notes,
    })
    .eq('id', holidayId)
    .select(HOLIDAY_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update public holiday.'),
    }
  }

  return {
    data: mapHolidayRow(data as RawHolidayRow),
    error: null,
  }
}
