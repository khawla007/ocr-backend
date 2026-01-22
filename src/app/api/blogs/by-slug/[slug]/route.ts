import { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { apiSuccess, errors } from '@/lib/api-response'
import { toApiError } from '@/lib/errors'
import { getRequestId, withRequestId } from '@/lib/request-id'

// GET /api/blogs/by-slug/[slug] - Get blog by slug
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const requestId = getRequestId(request)

  try {
    const { slug } = await params
    const supabase = createAdminClient()

    const { data, error } = await supabase
      .from('blogs')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .is('deleted_at', null)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        const response = errors.notFound('Blog not found', { request_id: requestId })
        return withRequestId(request, response)
      }
      throw error
    }

    // Increment view count
    await supabase
      .from('blogs')
      .update({ view_count: (data.view_count || 0) + 1 })
      .eq('id', data.id)

    // Get updated blog with new view count
    const { data: updatedBlog } = await supabase
      .from('blogs')
      .select('*')
      .eq('id', data.id)
      .single()

    const response = apiSuccess({ blog: updatedBlog }, 200, { request_id: requestId })
    return withRequestId(request, response)

  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}
