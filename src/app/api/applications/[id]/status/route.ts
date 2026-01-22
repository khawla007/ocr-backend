import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { statusUpdateSchema } from '@/lib/validations'

// PUT /api/applications/[id]/status - Update application status with logging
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

    const validatedData = statusUpdateSchema.parse(body)

    // Get current status
    const { data: currentApp } = await supabase
      .from('applications')
      .select('status')
      .eq('id', id)
      .single()

    if (!currentApp) {
      return NextResponse.json(
        { error: 'Application not found' },
        { status: 404 }
      )
    }

    // Update status
    const { data: application, error: updateError } = await supabase
      .from('applications')
      .update({ status: validatedData.status })
      .eq('id', id)
      .select()
      .single()

    if (updateError) throw updateError

    // Create status log
    const { error: logError } = await supabase
      .from('status_logs')
      .insert({
        application_id: id,
        old_status: currentApp.status,
        new_status: validatedData.status,
        changed_by: user.id,
        change_reason: validatedData.reason
      })

    if (logError) {
      console.error('Failed to create status log:', logError)
    }

    return NextResponse.json({ application })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update status' },
      { status: error.cause?.status || 500 }
    )
  }
}
