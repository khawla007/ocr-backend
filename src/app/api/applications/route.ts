import { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { applicationSchema, applicationsQuerySchema } from '@/lib/validations'
import { apiSuccess, apiPaginated, errors } from '@/lib/api-response'
import { toApiError } from '@/lib/errors'
import { getRequestId, withRequestId } from '@/lib/request-id'
import { sanitizeLikeQuery } from '@/lib/sanitize'

// GET /api/applications - List applications with filters
export async function GET(request: NextRequest) {
  const requestId = getRequestId(request)
  
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { searchParams } = new URL(request.url)

    // Parse and validate query parameters
    const queryValidated = applicationsQuerySchema.parse({
      status: searchParams.get('status') || undefined,
      country_id: searchParams.get('country_id') || undefined,
      visa_type: searchParams.get('visa_type') || undefined,
      search: searchParams.get('search') || undefined,
      page: parseInt(searchParams.get('page') || '1'),
      limit: parseInt(searchParams.get('limit') || '50'),
      from: searchParams.get('from') || undefined,
      to: searchParams.get('to') || undefined
    })

    let query = supabase
      .from('applications')
      .select('*, countries(name, code)', { count: 'exact' })
      .order('submitted_at', { ascending: false })

    // Apply filters
    if (queryValidated.status) {
      query = query.eq('status', queryValidated.status)
    }

    if (queryValidated.country_id) {
      query = query.eq('destination_country', queryValidated.country_id)
    }

    if (queryValidated.visa_type) {
      query = query.eq('visa_type', queryValidated.visa_type)
    }

    // Sanitize search input to prevent injection
    if (queryValidated.search) {
      const safeSearch = sanitizeLikeQuery(queryValidated.search)
      query = query.or(`first_name.ilike.%${safeSearch}%,last_name.ilike.%${safeSearch}%,email.ilike.%${safeSearch}%,passport_number.ilike.%${safeSearch}%`)
    }

    if (queryValidated.from) {
      query = query.gte('submitted_at', queryValidated.from)
    }

    if (queryValidated.to) {
      query = query.lte('submitted_at', queryValidated.to)
    }

    // Pagination
    const from = (queryValidated.page - 1) * queryValidated.limit
    const to = from + queryValidated.limit - 1

    const { data, error, count } = await query.range(from, to)

    if (error) throw error

    const response = apiPaginated(
      data || [],
      queryValidated.page,
      queryValidated.limit,
      count || 0,
      { request_id: requestId }
    )
    
    return withRequestId(request, response)
    
  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}

// POST /api/applications - Create new application
export async function POST(request: NextRequest) {
  const requestId = getRequestId(request)
  
  try {
    // Don't require auth for public submission (from frontend)
    // But we could add a rate limiter or captcha here

    const supabase = createAdminClient()
    const body = await request.json()

    const validatedData = applicationSchema.parse(body)

    // Check if passport number already has a pending/active application
    const { data: existing } = await supabase
      .from('applications')
      .select('id, status')
      .eq('passport_number', validatedData.passport_number)
      .in('status', ['pending', 'under_review'])
      .single()

    if (existing) {
      const response = errors.conflict('An active application with this passport number already exists', { request_id: requestId })
      return withRequestId(request, response)
    }

    const { data, error } = await supabase
      .from('applications')
      .insert({
        ...validatedData,
        status: 'pending'
      })
      .select()
      .single()

    if (error) throw error

    const response = apiSuccess({ application: data }, 201, { request_id: requestId })
    return withRequestId(request, response)
    
  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}
