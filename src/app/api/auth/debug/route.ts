import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'

export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient()

    // Get all users
    const { data: users, error: usersError } = await supabase.auth.admin.listUsers()

    // Get all user_roles
    const { data: roles, error: rolesError } = await supabase
      .from('user_roles')
      .select('*')

    return NextResponse.json({
      users: users?.users || [],
      roles: roles || [],
      usersError: usersError?.message,
      rolesError: rolesError?.message
    })
  } catch (error: any) {
    return NextResponse.json({
      error: error.message,
      stack: error.stack
    }, { status: 500 })
  }
}
