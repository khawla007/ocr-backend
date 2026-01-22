import { createAdminClient, createServerClient } from '@/lib/supabase-server'
import { cookies } from 'next/headers'
import { UnauthorizedError, ForbiddenError } from '@/lib/errors'

export interface User {
  id: string
  email?: string
  user_roles?: {
    role: string
    permissions: Record<string, boolean>
  }
}

export async function getServerUser(): Promise<User | null> {
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get('user_session')

  if (!sessionCookie) {
    return null
  }

  try {
    const session = JSON.parse(sessionCookie.value)
    return {
      id: session.userId,
      email: session.email,
      user_roles: {
        role: session.role,
        permissions: {}
      }
    }
  } catch {
    return null
  }
}

export async function requireAuth(): Promise<User> {
  const user = await getServerUser()

  if (!user) {
    throw new UnauthorizedError()
  }

  return user
}

export async function requireRole(user: User, roles: string[]): Promise<void> {
  if (!user.user_roles || !roles.includes(user.user_roles.role)) {
    throw new ForbiddenError('You do not have permission to access this resource')
  }
}

export async function requirePermission(user: User, permission: string): Promise<void> {
  if (!user.user_roles?.permissions?.[permission]) {
    throw new ForbiddenError('You do not have permission to perform this action')
  }
}
