import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { noteSchema } from '@/lib/validations'

// GET /api/applications/[id]/notes - Get notes for application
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
      .from('application_notes')
      .select('*, users(email, user_metadata->>name)')
      .eq('application_id', id)
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ notes: data || [] })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch notes' },
      { status: error.cause?.status || 500 }
    )
  }
}

// POST /api/applications/[id]/notes - Add note to application
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { id } = await params
    const body = await request.json()

    const validatedData = noteSchema.parse(body)

    const { data, error } = await supabase
      .from('application_notes')
      .insert({
        application_id: id,
        note: validatedData.note,
        is_internal: validatedData.is_internal ?? true,
        created_by: user.id
      })
      .select('*, users(email, user_metadata->>name)')
      .single()

    if (error) throw error

    return NextResponse.json({ note: data }, { status: 201 })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create note' },
      { status: error.cause?.status || 500 }
    )
  }
}
