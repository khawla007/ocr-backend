import { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { apiSuccess, apiPaginated, errors } from '@/lib/api-response'
import { toApiError } from '@/lib/errors'
import { getRequestId, withRequestId } from '@/lib/request-id'

// Zod schemas for validation
import { z } from 'zod'

const blogSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  slug: z.string().min(3, 'Slug must be at least 3 characters').regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
  excerpt: z.string().optional(),
  content: z.string().min(10, 'Content must be at least 10 characters'),
  featured_image: z.string().url().optional().nullable(),
  category: z.string().default('general'),
  tags: z.array(z.string()).default([]),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  is_featured: z.boolean().default(false),
  featured_order: z.number().int().min(0).default(0),
  meta_title: z.string().optional().nullable(),
  meta_description: z.string().optional().nullable(),
  meta_keywords: z.array(z.string()).optional(),
})

const blogUpdateSchema = blogSchema.partial()

const blogsQuerySchema = z.object({
  status: z.enum(['draft', 'published', 'archived', 'all']).optional(),
  category: z.string().optional(),
  search: z.string().optional(),
  featured: z.string().optional(),
  author_id: z.string().uuid().optional(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(20),
  sort_by: z.enum(['created_at', 'published_at', 'title', 'view_count']).default('created_at'),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
})

type Blog = z.infer<typeof blogSchema>

// GET /api/blogs - List blogs with filters
export async function GET(request: NextRequest) {
  const requestId = getRequestId(request)

  try {
    const { searchParams } = new URL(request.url)
    const queryValidated = blogsQuerySchema.parse({
      status: searchParams.get('status') || undefined,
      category: searchParams.get('category') || undefined,
      search: searchParams.get('search') || undefined,
      featured: searchParams.get('featured') || undefined,
      author_id: searchParams.get('author_id') || undefined,
      page: parseInt(searchParams.get('page') || '1'),
      limit: parseInt(searchParams.get('limit') || '20'),
      sort_by: searchParams.get('sort_by') || 'created_at',
      sort_order: searchParams.get('sort_order') || 'desc',
    })

    const supabase = createAdminClient()

    // Build query
    let query = supabase
      .from('blogs')
      .select('*', { count: 'exact' })

    // Apply status filter
    if (queryValidated.status && queryValidated.status !== 'all') {
      query = query.eq('status', queryValidated.status)
    } else if (queryValidated.status !== 'all') {
      // Default to published for public access
      const user = await requireAuth().catch(() => null)
      if (!user) {
        query = query.eq('status', 'published')
      }
    }

    // Apply other filters
    if (queryValidated.category) {
      query = query.eq('category', queryValidated.category)
    }

    if (queryValidated.author_id) {
      query = query.eq('author_id', queryValidated.author_id)
    }

    if (queryValidated.featured === 'true') {
      query = query.eq('is_featured', true).order('featured_order', { ascending: true })
    }

    // Search functionality
    if (queryValidated.search) {
      query = query.or(`title.ilike.%${queryValidated.search}%,excerpt.ilike.%${queryValidated.search}%`)
    }

    // Ordering
    query = query.order(queryValidated.sort_by, { ascending: queryValidated.sort_order === 'asc' })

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

// POST /api/blogs - Create new blog
export async function POST(request: NextRequest) {
  const requestId = getRequestId(request)

  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const body = await request.json()

    const validatedData = blogSchema.parse(body)

    // Check if slug already exists
    const { data: existing } = await supabase
      .from('blogs')
      .select('id')
      .eq('slug', validatedData.slug)
      .single()

    if (existing) {
      const response = errors.conflict('A blog with this slug already exists', { request_id: requestId })
      return withRequestId(request, response)
    }

    // Set author and published date if publishing
    const blogData: any = {
      ...validatedData,
      author_id: user.id,
    }

    if (validatedData.status === 'published') {
      blogData.published_at = blogData.published_at || new Date().toISOString()
    }

    const { data, error } = await supabase
      .from('blogs')
      .insert(blogData)
      .select()
      .single()

    if (error) throw error

    const response = apiSuccess({ blog: data }, 201, { request_id: requestId })
    return withRequestId(request, response)

  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}
