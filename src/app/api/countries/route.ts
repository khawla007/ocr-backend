import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { countrySchema, countriesQuerySchema } from '@/lib/validations'

// GET /api/countries - List countries
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { searchParams } = new URL(request.url)

    // Parse query params
    const queryParams = countriesQuerySchema.parse(Object.fromEntries(searchParams))

    let query = supabase
      .from('countries')
      .select('*')
      .order('display_order', { ascending: true })

    // Apply filters
    if (queryParams.isActive !== undefined) {
      query = query.eq('is_active', queryParams.isActive)
    }

    if (queryParams.search) {
      query = query.or(`name.ilike.%${queryParams.search}%,code.ilike.%${queryParams.search}%`)
    }

    // Apply pagination
    const from = (queryParams.page - 1) * queryParams.limit
    const to = from + queryParams.limit - 1

    const { data, error, count } = await query.range(from, to)

    if (error) throw error

    return NextResponse.json({
      countries: data || [],
      pagination: {
        page: queryParams.page,
        limit: queryParams.limit,
        total: count || 0
      }
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch countries' },
      { status: error.cause?.status || 500 }
    )
  }
}

// POST /api/countries - Create country
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const body = await request.json()

    // Validate
    const validatedData = countrySchema.parse(body)

    // Check if code already exists
    const { data: existing } = await supabase
      .from('countries')
      .select('id')
      .eq('code', validatedData.code)
      .single()

    if (existing) {
      return NextResponse.json(
        { error: 'Country with this code already exists' },
        { status: 409 }
      )
    }

    // Create country
    const { data, error } = await supabase
      .from('countries')
      .insert({
        ...validatedData,
        created_by: user.id
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ country: data }, { status: 201 })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create country' },
      { status: error.cause?.status || 500 }
    )
  }
}
