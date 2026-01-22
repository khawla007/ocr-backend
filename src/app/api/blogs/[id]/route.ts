import { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { apiSuccess, errors } from '@/lib/api-response'
import { toApiError } from '@/lib/errors'
import { getRequestId, withRequestId } from '@/lib/request-id'
import { z } from 'zod'

const blogUpdateSchema = z.object({
  title: z.string().min(3).optional(),
  slug: z.string().min(3).regex(/^[a-z0-9-]+$/).optional(),
  excerpt: z.string().optional(),
  content: z.string().min(10).optional(),
  featured_image: z.string().url().nullable().optional(),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  is_featured: z.boolean().optional(),
  featured_order: z.number().int().min(0).optional(),
  meta_title: z.string().nullable().optional(),
  meta_description: z.string().nullable().optional(),
  meta_keywords: z.array(z.string()).optional(),
})

// GET /api/blogs/[id] - Get single blog
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = getRequestId(request)

  try {
    const { id } = await params
    const supabase = createAdminClient()

    const { data, error } = await supabase
      .from('blogs')
      .select('*')
      .eq('id', id)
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
      .eq('id', id)

    const response = apiSuccess({ blog: data }, 200, { request_id: requestId })
    return withRequestId(request, response)

  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}

// PUT /api/blogs/[id] - Update blog
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = getRequestId(request)

  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const { id } = await params
    const supabase = createAdminClient()
    const body = await request.json()

    const validatedData = blogUpdateSchema.parse(body)

    // Check if blog exists
    const { data: existing } = await supabase
      .from('blogs')
      .select('id, status')
      .eq('id', id)
      .single()

    if (!existing) {
      const response = errors.notFound('Blog not found', { request_id: requestId })
      return withRequestId(request, response)
    }

    // Check new slug uniqueness
    if (validatedData.slug && validatedData.slug !== existing.slug) {
      const { data: slugCheck } = await supabase
        .from('blogs')
        .select('id')
        .eq('slug', validatedData.slug)
        .neq('id', id)
        .single()

      if (slugCheck) {
        const response = errors.conflict('A blog with this slug already exists', { request_id: requestId })
        return withRequestId(request, response)
      }
    }

    // Handle published_at
    const updateData: any = { ...validatedData }

    if (validatedData.status === 'published' && existing.status !== 'published') {
      updateData.published_at = updateData.published_at || new Date().toISOString()
    }

    const { data, error } = await supabase
      .from('blogs')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    const response = apiSuccess({ blog: data }, 200, { request_id: requestId })
    return withRequestId(request, response)

  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}

// DELETE /api/blogs/[id] - Delete blog
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = getRequestId(request)

  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const { id } = await params
    const supabase = createAdminClient()

    // Soft delete
    const { error } = await supabase
      .from('blogs')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)

    if (error) throw error

    const response = apiSuccess(
      { message: 'Blog deleted successfully' },
      200,
      { request_id: requestId }
    )
    return withRequestId(request, response)

  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}
