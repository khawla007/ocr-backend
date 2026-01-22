import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { countryUpdateSchema } from '@/lib/validations'

// GET /api/countries/[id] - Get single country
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { id } = await params

    const { data, error } = await supabase
      .from('countries')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    if (!data) {
      return NextResponse.json(
        { error: 'Country not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ country: data })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch country' },
      { status: error.cause?.status || 500 }
    )
  }
}

// PUT /api/countries/[id] - Update country
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { id } = await params
    const body = await request.json()

    // Validate
    const validatedData = countryUpdateSchema.parse(body)

    // Check if code is being changed and if it conflicts
    if (validatedData.code) {
      const { data: existing } = await supabase
        .from('countries')
        .select('id')
        .eq('code', validatedData.code)
        .neq('id', id)
        .single()

      if (existing) {
        return NextResponse.json(
          { error: 'Country with this code already exists' },
          { status: 409 }
        )
      }
    }

    // Update country
    const { data, error } = await supabase
      .from('countries')
      .update({
        ...validatedData,
        updated_by: user.id
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    if (!data) {
      return NextResponse.json(
        { error: 'Country not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ country: data })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update country' },
      { status: error.cause?.status || 500 }
    )
  }
}

// DELETE /api/countries/[id] - Delete country
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { id } = await params

    // Check if country has visa types
    const { data: visaTypes } = await supabase
      .from('visa_types')
      .select('id')
      .eq('country_id', id)
      .limit(1)

    if (visaTypes && visaTypes.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete country with existing visa types' },
        { status: 400 }
      )
    }

    const { error } = await supabase
      .from('countries')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete country' },
      { status: error.cause?.status || 500 }
    )
  }
}
