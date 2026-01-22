import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function GET() {
  try {
    const cookieStore = await cookies()
    const sessionCookie = cookieStore.get('user_session')

    if (!sessionCookie) {
      return NextResponse.json(
        { error: 'No session found' },
        { status: 401 }
      )
    }

    try {
      const session = JSON.parse(sessionCookie.value)

      return NextResponse.json({
        user: {
          id: session.userId,
          email: session.email,
          user_roles: {
            role: session.role,
            permissions: {}
          }
        }
      })
    } catch (parseError) {
      return NextResponse.json(
        { error: 'Invalid session' },
        { status: 401 }
      )
    }
  } catch (error: any) {
    console.error('Auth me error:', error)
    return NextResponse.json(
      { error: 'Server error' },
      { status: 500 }
    )
  }
}
