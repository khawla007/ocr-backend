import { z } from 'zod'

// ============================================
// COUNTRY SCHEMAS
// ============================================
export const countrySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  code: z.string().min(2, 'Code must be 2 characters').max(2).toUpperCase(),
  iso3: z.string().length(3).toUpperCase().optional(),
  numeric_code: z.number().int().positive().optional(),
  region: z.string().optional(),
  subregion: z.string().optional(),
  continent: z.string().optional(),
  is_active: z.boolean().default(true),
  requires_visa: z.boolean().default(true),
  display_order: z.number().int().default(0),
  flag_url: z.string().url().optional().or(z.literal(''))
})

export const countryUpdateSchema = countrySchema.partial()

export type CountryInput = z.infer<typeof countrySchema>

// ============================================
// VISA TYPE SCHEMAS
// ============================================
export const visaTypeSchema = z.object({
  country_id: z.string().uuid('Invalid country ID'),
  name: z.string().min(1, 'Name is required').max(100),
  slug: z.string().min(1, 'Slug is required').max(50).regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
  description: z.string().optional(),
  processing_days: z.number().int().min(1).default(30),
  fee_amount: z.number().nonnegative().optional(),
  fee_currency: z.string().length(3).default('USD'),
  required_documents: z.array(z.string()).default([]),
  form_fields: z.record(z.string(), z.any()).default({}),
  is_active: z.boolean().default(true),
  display_order: z.number().int().default(0)
})

export const visaTypeUpdateSchema = visaTypeSchema.partial()

export type VisaTypeInput = z.infer<typeof visaTypeSchema>

// ============================================
// APPLICATION SCHEMAS
// ============================================
export const applicationSchema = z.object({
  visa_type: z.enum(['tourist', 'business', 'student', 'work']),
  destination_country: z.string().min(1, 'Destination country is required'),
  purpose: z.string().min(10, 'Purpose must be at least 10 characters').max(1000),
  travel_date: z.string().or(z.date()).refine((date: string | Date) => {
    const d = new Date(date)
    return d > new Date()
  }, 'Travel date must be in the future'),
  duration: z.string().min(1, 'Duration is required'),
  first_name: z.string().min(2, 'First name must be at least 2 characters').max(50),
  last_name: z.string().min(2, 'Last name must be at least 2 characters').max(50),
  date_of_birth: z.string().or(z.date()),
  passport_number: z.string().min(6).max(20).regex(/^[A-Z0-9]+$/, 'Passport number must contain only uppercase letters and numbers'),
  nationality: z.string().min(2).max(3),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(10).max(20),
  address: z.string().min(10).max(500),
  ocr_data: z.any().optional()
})

export const applicationUpdateSchema = applicationSchema.partial()

export type ApplicationInput = z.infer<typeof applicationSchema>

// ============================================
// STATUS UPDATE SCHEMA
// ============================================
export const statusUpdateSchema = z.object({
  status: z.enum(['pending', 'under_review', 'approved', 'rejected', 'additional_info_required']),
  reason: z.string().max(500).optional()
})

export type StatusUpdateInput = z.infer<typeof statusUpdateSchema>

// ============================================
// NOTE SCHEMA
// ============================================
export const noteSchema = z.object({
  note: z.string().min(1).max(2000),
  is_internal: z.boolean().default(true)
})

export type NoteInput = z.infer<typeof noteSchema>

// ============================================
// QUERY PARAM SCHEMAS
// ============================================
export const applicationsQuerySchema = z.object({
  status: z.enum(['pending', 'under_review', 'approved', 'rejected', 'additional_info_required']).optional(),
  country_id: z.string().uuid().optional(),
  visa_type: z.enum(['tourist', 'business', 'student', 'work']).optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50),
  from: z.string().optional(),
  to: z.string().optional()
})

export const countriesQuerySchema = z.object({
  isActive: z.coerce.boolean().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50)
})

export const visaTypesQuerySchema = z.object({
  country_id: z.string().uuid().optional(),
  is_active: z.coerce.boolean().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50)
})
