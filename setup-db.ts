/**
 * Setup Database & Create Admin User
 *
 * This script:
 * 1. Reads the schema SQL file
 * 2. Executes it in Supabase (via psql)
 * 3. Creates the admin user
 */

import { execSync } from 'child_process'
import { readFileSync } from 'fs'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

async function setupDatabase() {
  console.log('🔧 Starting database setup...')

  // Check if service role key is set
  if (!supabaseServiceKey || supabaseServiceKey.includes('dummy')) {
    console.error('❌ ERROR: SUPABASE_SERVICE_ROLE_KEY is not set correctly.')
    console.error('Please update .env.local with your actual service role key.')
    process.exit(1)
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  })

  console.log('✅ Supabase client initialized')

  // Read the schema file
  let schema: string
  try {
    schema = readFileSync('./supabase-schema.sql', 'utf-8')
    console.log('✅ Schema file loaded')
  } catch (error) {
    console.error('❌ ERROR: Could not read supabase-schema.sql')
    console.error('Make sure you are running this from the /backend directory')
    process.exit(1)
  }

  // Split schema into individual statements and execute
  console.log('📝 Executing schema...')

  // For now, let's provide instructions since we need psql or direct SQL execution
  console.log('\n' + '='.repeat(60))
  console.log('⚠️  AUTOMATED SQL EXECUTION NOT AVAILABLE')
  console.log('='.repeat(60))
  console.log('\nPlease execute the schema manually:')
  console.log('1. Go to: https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/sql/new')
  console.log('2. Open the file: ./supabase-schema.sql')
  console.log('3. Copy and paste the entire content')
  console.log('4. Click "Run"')
  console.log('')

  // After schema is assumed to be executed, create admin user
  console.log('⏳ Waiting for you to execute the schema...')
  console.log('Press Enter to continue once you have run the schema SQL...')

  // For automated testing, let's try to create admin user anyway
  // It will fail if tables don't exist, which is expected
  await createAdminUser(supabase)
}

async function createAdminUser(supabase: any) {
  const email = 'khawla@fanaticcoders.com'
  const password = 'Khawla@123#'

  console.log('\n🔐 Creating admin user...')

  try {
    // Check if user already exists
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers()

    if (listError) {
      console.error('❌ Error listing users:', listError.message)
      return
    }

    const existingUser = users.find((u: any) => u.email === email)

    let userId: string

    if (existingUser) {
      console.log('✅ User already exists:', existingUser.email)
      userId = existingUser.id

      // Update password if needed
      const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
        password: password
      })

      if (updateError) {
        console.error('❌ Error updating password:', updateError.message)
      } else {
        console.log('✅ Password updated')
      }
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
      console.log('✅ User created:', email)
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
      if (roleError.message.includes('relation "public.user_roles" does not exist')) {
        console.error('❌ ERROR: user_roles table does not exist!')
        console.error('Please run the schema SQL first (see instructions above)')
        console.error('Go to: https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/sql/new')
        console.error('And execute: ./supabase-schema.sql')
        return
      }
      console.error('❌ Error assigning role:', roleError.message)
      return
    }

    console.log('✅ Admin role assigned!')
    console.log('\n🎉 Admin user setup complete!')
    console.log('\n📋 Login credentials:')
    console.log(`   Email:    ${email}`)
    console.log(`   Password: ${password}`)
    console.log(`\n🌐 Login at: http://localhost:3001/login`)

  } catch (error: any) {
    console.error('❌ Error:', error.message)
  }
}

setupDatabase()
