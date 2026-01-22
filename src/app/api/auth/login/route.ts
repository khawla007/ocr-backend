import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { createClient as createBrowserClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json()

    // Use anon key client for authentication
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createBrowserClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 401 }
      )
    }

    console.log('✅ User authenticated:', data.user.id, data.user.email)

    // Use admin client to check role (bypasses RLS)
    const adminClient = createAdminClient()

    const { data: userRole, error: roleError } = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', data.user.id)
      .maybeSingle()

    console.log('📊 Role lookup:', { userRole, roleError })

    if (!userRole) {
      return NextResponse.json(
        { error: 'No role found. Please contact administrator.' },
        { status: 403 }
      )
    }

    if (!['admin', 'vendor'].includes(userRole.role)) {
      return NextResponse.json(
        { error: 'Access denied. Admin or vendor access required.' },
        { status: 403 }
      )
    }

    console.log('✅ Login successful, role:', userRole.role)

    // Set simple session cookie that we can check in middleware
    const response = NextResponse.json({
      success: true,
      user: {
        id: data.user.id,
        email: data.user.email
      },
      role: userRole.role
    })

    // Set a simple session cookie with user ID and role
    response.cookies.set('user_session', JSON.stringify({
      userId: data.user.id,
      email: data.user.email,
      role: userRole.role,
      accessToken: data.session.access_token
    }), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7 // 7 days
    })

    return response
  } catch (error: any) {
    console.error('❌ Login error:', error)
    return NextResponse.json(
      { error: error.message || 'Login failed' },
      { status: 500 }
    )
  }
}
