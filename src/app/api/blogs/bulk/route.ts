import { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { apiSuccess, errors } from '@/lib/api-response'
import { toApiError } from '@/lib/errors'
import { getRequestId, withRequestId } from '@/lib/request-id'
import { z } from 'zod'

const bulkDeleteSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, 'At least one ID is required'),
})

const bulkUpdateSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, 'At least one ID is required'),
  updates: z.object({
    status: z.enum(['draft', 'published', 'archived']).optional(),
    is_featured: z.boolean().optional(),
    category: z.string().optional(),
  }),
})

// POST /api/blogs/bulk - Bulk operations
export async function POST(request: NextRequest) {
  const requestId = getRequestId(request)

  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const body = await request.json()
    const { action } = body

    if (action === 'delete') {
      const validated = bulkDeleteSchema.parse(body)

      // Soft delete multiple blogs
      const { error } = await supabase
        .from('blogs')
        .update({ deleted_at: new Date().toISOString() })
        .in('id', validated.ids)

      if (error) throw error

      const response = apiSuccess(
        {
          message: `Successfully deleted ${validated.ids.length} blog(s)`,
          deleted_count: validated.ids.length
        },
        200,
        { request_id: requestId }
      )
      return withRequestId(request, response)

    } else if (action === 'update') {
      const validated = bulkUpdateSchema.parse(body)

      const { data, error } = await supabase
        .from('blogs')
        .update(validated.updates)
        .in('id', validated.ids)
        .select()

      if (error) throw error

      const response = apiSuccess(
        {
          message: `Successfully updated ${validated.ids.length} blog(s)`,
          updated_count: data?.length || 0,
          blogs: data
        },
        200,
        { request_id: requestId }
      )
      return withRequestId(request, response)

    } else {
      const response = errors.badRequest(
        'Invalid action. Use "delete" or "update"',
        { request_id: requestId }
      )
      return withRequestId(request, response)
    }

  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}
