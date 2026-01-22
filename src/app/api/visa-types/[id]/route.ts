import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { visaTypeUpdateSchema } from '@/lib/validations'

// GET /api/visa-types/[id] - Get single visa type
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
      .from('visa_types')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    if (!data) {
      return NextResponse.json(
        { error: 'Visa type not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ visa_type: data })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch visa type' },
      { status: error.cause?.status || 500 }
    )
  }
}

// PUT /api/visa-types/[id] - Update visa type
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

    const validatedData = visaTypeUpdateSchema.parse(body)

    // Check if slug is being changed and if it conflicts
    if (validatedData.slug) {
      const { data: visaType } = await supabase
        .from('visa_types')
        .select('country_id')
        .eq('id', id)
        .single()

      if (!visaType) {
        return NextResponse.json(
          { error: 'Visa type not found' },
          { status: 404 }
        )
      }

      const { data: existing } = await supabase
        .from('visa_types')
        .select('id')
        .eq('country_id', visaType.country_id)
        .eq('slug', validatedData.slug)
        .neq('id', id)
        .single()

      if (existing) {
        return NextResponse.json(
          { error: 'Visa type with this slug already exists for this country' },
          { status: 409 }
        )
      }
    }

    const { data, error } = await supabase
      .from('visa_types')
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
        { error: 'Visa type not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ visa_type: data })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update visa type' },
      { status: error.cause?.status || 500 }
    )
  }
}

// DELETE /api/visa-types/[id] - Delete visa type
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { id } = await params

    const { error } = await supabase
      .from('visa_types')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete visa type' },
      { status: error.cause?.status || 500 }
    )
  }
}
