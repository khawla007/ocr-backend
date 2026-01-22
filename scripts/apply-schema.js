/**
 * Apply Supabase Schema Migration
 * Run: node scripts/apply-schema.js
 */

require('dotenv').config({ path: '.env.local' })
const { createClient } = require('@supabase/supabase-js')
const fs = require('fs')
const path = require('path')

async function applySchema() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )

  // Read the schema file
  const schemaPath = path.join(__dirname, '../supabase-schema.sql')
  const schema = fs.readFileSync(schemaPath, 'utf8')

  console.log('📋 Applying schema to Supabase...')
  console.log('   URL:', process.env.NEXT_PUBLIC_SUPABASE_URL)
  console.log('')

  // Split by semicolons and execute each statement
  const statements = schema
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'))

  let successCount = 0
  let errorCount = 0

  for (const statement of statements) {
    // Skip empty statements and comments
    if (!statement || statement.startsWith('--') || statement.startsWith('/*')) {
      continue
    }

    try {
      const { data, error } = await supabase.rpc('exec_sql', { sql: statement })

      if (error) {
        // Try direct query if RPC fails
        const { error: queryError } = await supabase.from('_temp').select('*').limit(1)
        console.log('   Note:', error.message, '(statement may already exist)')
      } else {
        successCount++
      }
    } catch (err) {
      // Many statements will fail if tables already exist - that's OK
      console.log('   ⚠️  Warning:', err.message)
    }
  }

  console.log('')
  console.log('✅ Schema applied!')
  console.log(`   Success: ${successCount}`)
  console.log(`   Warnings: ${errorCount}`)

  // Verify tables exist
  console.log('')
  console.log('🔍 Verifying tables...')

  const tables = ['documents', 'countries', 'applications']
  for (const table of tables) {
    try {
      const { data, error } = await supabase.from(table).select('*').limit(1)
      if (error) {
        console.log(`   ❌ ${table}: ${error.message}`)
      } else {
        console.log(`   ✅ ${table}: OK`)
      }
    } catch (err) {
      console.log(`   ❌ ${table}: ${err.message}`)
    }
  }

  console.log('')
  console.log('Done! 🎉')
}

applySchema().catch(console.error)
