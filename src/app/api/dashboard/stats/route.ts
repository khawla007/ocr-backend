import { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth } from '@/lib/middleware'
import { apiSuccess, errors } from '@/lib/api-response'
import { toApiError } from '@/lib/errors'
import { getRequestId, withRequestId } from '@/lib/request-id'

export async function GET(request: NextRequest) {
  const requestId = getRequestId(request)
  
  try {
    const user = await requireAuth()

    const supabase = createAdminClient()

    // Get statistics in parallel for better performance
    const [
      { count: totalApplications },
      { count: pendingApplications },
      { count: approvedApplications },
      { count: activeCountries },
      { count: totalVisaTypes }
    ] = await Promise.all([
      supabase.from('applications').select('*', { count: 'exact', head: true }),
      supabase.from('applications').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('applications').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
      supabase.from('countries').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabase.from('visa_types').select('*', { count: 'exact', head: true }).eq('is_active', true)
    ])

    const stats = {
      totalApplications: totalApplications || 0,
      pendingApplications: pendingApplications || 0,
      approvedApplications: approvedApplications || 0,
      activeCountries: activeCountries || 0,
      totalVisaTypes: totalVisaTypes || 0
    }

    const response = apiSuccess(stats, 200, { request_id: requestId })
    return withRequestId(request, response)
    
  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}
