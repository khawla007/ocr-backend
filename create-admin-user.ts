/**
 * Create Admin User Script
 *
 * This script creates an admin user with email: khawla@fanaticcoders.com
 * and assigns them the 'admin' role.
 *
 * PREREQUISITES:
 * 1. Update SUPABASE_SERVICE_ROLE_KEY in .env.local with your actual service role key from Supabase
 * 2. Run: npx tsx create-admin-user.ts
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseServiceKey || supabaseServiceKey.includes('dummy')) {
  console.error('❌ ERROR: SUPABASE_SERVICE_ROLE_KEY is not set or has dummy value.')
  console.error('Please update .env.local with your actual Supabase service role key.')
  console.error('\nYou can get it from: Supabase Dashboard > Project Settings > API > service_role (secret)')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function createAdminUser() {
  const email = 'khawla@fanaticcoders.com'
  const password = 'Khawla@123#'

  console.log('🔧 Creating admin user...')

  try {
    // Check if user already exists
    const { data: existingUsers, error: listError } = await supabase.auth.admin.listUsers()

    if (listError) {
      console.error('❌ Error listing users:', listError.message)
      return
    }

    const existingUser = existingUsers.users.find(u => u.email === email)

    let userId: string

    if (existingUser) {
      console.log('✅ User already exists, updating password...')
      userId = existingUser.id

      // Update user password
      const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
        password: password
      })

      if (updateError) {
        console.error('❌ Error updating password:', updateError.message)
        return
      }

      console.log('✅ Password updated successfully')
    } else {
      console.log('📝 Creating new user...')

      // Create new user
      const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          role: 'admin'
        }
      })

      if (createError) {
        console.error('❌ Error creating user:', createError.message)
        return
      }

      userId = newUser.user.id
      console.log('✅ User created successfully')
    }

    // Assign admin role
    console.log('🔐 Assigning admin role...')

    const { error: roleError } = await supabase
      .from('user_roles')
      .upsert({
        user_id: userId,
        role: 'admin',
        permissions: {},
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id'
      })

    if (roleError) {
      console.error('❌ Error assigning role:', roleError.message)
      return
    }

    console.log('✅ Admin role assigned successfully')
    console.log('\n🎉 Admin user setup complete!')
    console.log('\n📋 Login credentials:')
    console.log(`   Email:    ${email}`)
    console.log(`   Password: ${password}`)
    console.log(`\n🌐 Admin Panel: http://localhost:3001/dashboard`)

  } catch (error: any) {
    console.error('❌ Unexpected error:', error.message)
  }
}

createAdminUser()
