/**
 * Create Admin User Script (JavaScript)
 */

const { createClient } = require('@supabase/supabase-js')
const fs = require('fs')
const path = require('path')

// Load .env.local file
const envPath = path.join(__dirname, '.env.local')
const envContent = fs.readFileSync(envPath, 'utf-8')

// Parse env file
envContent.split('\n').forEach(line => {
  const match = line.match(/^([^#]+)=(.*)$/)
  if (match) {
    const [, key, value] = match
    if (key.trim() && !process.env[key]) {
      process.env[key.trim()] = value.trim()
    }
  }
})

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

async function createAdminUser() {
  console.log('🔐 Creating admin user...')

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  })

  const email = 'khawla@fanaticcoders.com'
  const password = 'Khawla@123#'

  try {
    // List users to check if user exists
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers()

    if (listError) {
      console.error('❌ Error listing users:', listError.message)
      return
    }

    const existingUser = users.find(u => u.email === email)
    let userId

    if (existingUser) {
      console.log('🗑️  Deleting existing user:', existingUser.email)
      const { error: deleteError } = await supabase.auth.admin.deleteUser(existingUser.id)

      if (deleteError) {
        console.error('❌ Error deleting user:', deleteError.message)
        return
      }
      console.log('✅ User deleted')
    }

    console.log('📝 Creating new user...')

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
      if (roleError.message.includes('relation') && roleError.message.includes('does not exist')) {
        console.error('\n❌ ERROR: Tables do not exist in Supabase!')
        console.error('\n⚠️  PLEASE RUN THE SCHEMA FIRST:')
        console.error('1. Go to: https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/sql/new')
        console.error('2. Open: /home/khawla/Documents/atlys/backend/supabase-schema.sql')
        console.error('3. Copy the entire file content')
        console.error('4. Paste into the SQL Editor')
        console.error('5. Click "Run"')
        console.error('\nAfter running the schema, run this script again:\n')
        console.error('  node create-admin-user.js\n')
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

  } catch (error) {
    console.error('❌ Error:', error.message)
  }
}

createAdminUser()
