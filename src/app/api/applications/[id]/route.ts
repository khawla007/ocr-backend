import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { applicationUpdateSchema } from '@/lib/validations'

// GET /api/applications/[id] - Get single application with notes and logs
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { id } = await params

    // Get application
    const { data: application, error: appError } = await supabase
      .from('applications')
      .select('*, countries(name, code)')
      .eq('id', id)
      .single()

    if (appError) throw appError
    if (!application) {
      return NextResponse.json(
        { error: 'Application not found' },
        { status: 404 }
      )
    }

    // Get status logs
    const { data: logs } = await supabase
      .from('status_logs')
      .select('*')
      .eq('application_id', id)
      .order('created_at', { ascending: false })

    // Get notes
    const { data: notes } = await supabase
      .from('application_notes')
      .select('*, users(email, user_metadata->>name)')
      .eq('application_id', id)
      .order('created_at', { ascending: false })

    return NextResponse.json({
      application,
      logs: logs || [],
      notes: notes || []
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch application' },
      { status: error.cause?.status || 500 }
    )
  }
}

// PUT /api/applications/[id] - Update application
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

    const validatedData = applicationUpdateSchema.parse(body)

    const { data, error } = await supabase
      .from('applications')
      .update(validatedData)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    if (!data) {
      return NextResponse.json(
        { error: 'Application not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ application: data })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update application' },
      { status: error.cause?.status || 500 }
    )
  }
}

// DELETE /api/applications/[id] - Delete application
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
      .from('applications')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete application' },
      { status: error.cause?.status || 500 }
    )
  }
}
