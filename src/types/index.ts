// ============================================
// DATABASE TYPES
// ============================================

export type UserRole = 'admin' | 'vendor' | 'applicant'

export interface User {
  id: string
  email?: string
  user_roles?: {
    role: UserRole
    permissions: Record<string, boolean>
  }
}

// ============================================
// COUNTRY TYPES
// ============================================
export interface Country {
  id: string
  name: string
  code: string
  iso3?: string
  numeric_code?: number
  region?: string
  subregion?: string
  continent?: string
  is_active: boolean
  requires_visa: boolean
  display_order: number
  flag_url?: string
  created_by?: string
  updated_by?: string
  created_at: string
  updated_at: string
}

export interface CountryWithVisaTypes extends Country {
  visa_types?: VisaType[]
}

// ============================================
// VISA TYPE TYPES
// ============================================
export interface VisaType {
  id: string
  country_id: string
  name: string
  slug: string
  description?: string
  processing_days: number
  fee_amount?: number
  fee_currency: string
  required_documents: string[]
  form_fields: Record<string, any>
  is_active: boolean
  display_order: number
  created_by?: string
  updated_by?: string
  created_at: string
  updated_at: string
}

// ============================================
// APPLICATION TYPES
// ============================================
export type ApplicationStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'additional_info_required'
export type VisaTypeEnum = 'tourist' | 'business' | 'student' | 'work'

export interface Application {
  id: string
  user_id?: string
  visa_type: VisaTypeEnum
  destination_country: string
  purpose: string
  travel_date: string
  duration: string
  first_name: string
  last_name: string
  date_of_birth: string
  passport_number: string
  nationality: string
  email: string
  phone: string
  address: string
  ocr_data?: Record<string, any>
  status: ApplicationStatus
  assigned_to?: string
  submitted_at: string
  updated_at: string
  source_ip?: string
  user_agent?: string
  updated_by?: string
  status_change_reason?: string
}

export interface ApplicationWithRelations extends Application {
  application_notes?: ApplicationNote[]
  status_logs?: StatusLog[]
  application_documents?: ApplicationDocument[]
}

// ============================================
// STATUS LOG TYPES
// ============================================
export interface StatusLog {
  id: string
  application_id: string
  old_status?: ApplicationStatus
  new_status: ApplicationStatus
  changed_by?: string
  change_reason?: string
  created_at: string
}

// ============================================
// NOTE TYPES
// ============================================
export interface ApplicationNote {
  id: string
  application_id: string
  note: string
  is_internal: boolean
  created_by?: string
  created_at: string
}

// ============================================
// DOCUMENT TYPES
// ============================================
export interface ApplicationDocument {
  id: string
  application_id: string
  document_type: string
  created_at: string
}
