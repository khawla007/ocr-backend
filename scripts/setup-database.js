/**
 * Setup Database Schema Script
 *
 * This script applies the Supabase schema to your database.
 *
 * PREREQUISITE: Get your DATABASE_URL from Supabase Dashboard:
 * 1. Go to https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/settings/database
 * 2. Copy the "Connection string" (PostgreSQL)
 * 3. Replace [YOUR-PASSWORD] with your database password
 *
 * Usage:
 *   export DATABASE_URL="postgresql://postgres.erofalybqrfetbxpmqwt:[YOUR-PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres"
 *   node scripts/setup-database.js
 *
 * OR add DATABASE_URL to your .env.local file
 */

require('dotenv').config({ path: '.env.local' })
const { Client } = require('pg')
const fs = require('fs')
const path = require('path')

async function setupDatabase() {
  const DATABASE_URL = process.env.DATABASE_URL

  if (!DATABASE_URL) {
    console.error('❌ DATABASE_URL is not set!')
    console.error('')
    console.error('Please get your DATABASE_URL from Supabase Dashboard:')
    console.error('https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/settings/database')
    console.error('')
    console.error('Then run:')
    console.error('  export DATABASE_URL="postgresql://..."')
    console.error('  node scripts/setup-database.js')
    process.exit(1)
  }

  console.log('🔌 Connecting to Supabase database...')

  const client = new Client({
    connectionString: DATABASE_URL
  })

  try {
    await client.connect()
    console.log('✅ Connected to database')
    console.log('')

    // Read the schema file
    const schemaPath = path.join(__dirname, '../supabase-schema.sql')
    const schema = fs.readFileSync(schemaPath, 'utf8')

    console.log('📋 Applying schema...')
    console.log('')

    // Execute the schema
    await client.query(schema)

    console.log('✅ Schema applied successfully!')
    console.log('')

    // Verify tables exist
    console.log('🔍 Verifying tables...')
    const tables = ['documents', 'countries', 'applications', 'user_roles']

    for (const table of tables) {
      const result = await client.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables
          WHERE table_schema = 'public'
          AND table_name = $1
        )
      `, [table])

      if (result.rows[0].exists) {
        console.log(`   ✅ ${table}: exists`)
      } else {
        console.log(`   ❌ ${table}: NOT found`)
      }
    }

    console.log('')
    console.log('🎉 Database setup complete!')
    console.log('')
    console.log('NEXT STEPS:')
    console.log('1. Create an admin user in Supabase Auth Dashboard')
    console.log('   https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/auth/users')
    console.log('')
    console.log('2. Get the user ID and add admin role:')
    console.log('   INSERT INTO user_roles (user_id, role) VALUES (\'USER_ID\', \'admin\');')
    console.log('')

  } catch (error) {
    console.error('❌ Error:', error.message)
    if (error.code) {
      console.error('   Code:', error.code)
    }
    process.exit(1)
  } finally {
    await client.end()
  }
}

setupDatabase()
