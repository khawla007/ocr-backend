import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { visaTypeSchema } from '@/lib/validations'

// GET /api/visa-types - List visa types
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { searchParams } = new URL(request.url)

    const countryId = searchParams.get('country_id')

    let query = supabase
      .from('visa_types')
      .select('*, countries(name, code)')
      .order('display_order', { ascending: true })

    if (countryId) {
      query = query.eq('country_id', countryId)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ visa_types: data || [] })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch visa types' },
      { status: error.cause?.status || 500 }
    )
  }
}

// POST /api/visa-types - Create visa type
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const body = await request.json()

    const validatedData = visaTypeSchema.parse(body)

    // Check if slug already exists for this country
    const { data: existing } = await supabase
      .from('visa_types')
      .select('id')
      .eq('country_id', validatedData.country_id)
      .eq('slug', validatedData.slug)
      .single()

    if (existing) {
      return NextResponse.json(
        { error: 'Visa type with this slug already exists for this country' },
        { status: 409 }
      )
    }

    const { data, error } = await supabase
      .from('visa_types')
      .insert({
        ...validatedData,
        created_by: user.id
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ visa_type: data }, { status: 201 })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create visa type' },
      { status: error.cause?.status || 500 }
    )
  }
}
