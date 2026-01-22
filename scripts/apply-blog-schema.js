#!/usr/bin/env node

/**
 * Blog Schema Setup Script
 *
 * This script applies the blog database schema to Supabase.
 * Run with: node scripts/apply-blog-schema.js
 */

const { createClient } = require('@supabase/supabase-js')

const supabaseUrl = 'https://erofalybqrfetbxpmqwt.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVyb2ZhbHlicXJmZXRieHBtcXd0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzUzNTQ0MywiZXhwIjoyMDc5MTExNDQzfQ.1co_VR6kbmtW0ERv75dAEGs2SsCP0ddcA2Bb9AxSlhI'

const supabase = createClient(supabaseUrl, supabaseKey)

async function applySchema() {
  console.log('🔧 Starting blog schema setup...\n')

  // Read the schema file
  const fs = require('fs')
  const path = require('path')
  const schemaPath = path.join(__dirname, '../supabase-blog-schema.sql')

  if (!fs.existsSync(schemaPath)) {
    console.error('❌ Schema file not found:', schemaPath)
    process.exit(1)
  }

  const schemaSQL = fs.readFileSync(schemaPath, 'utf8')

  // Split into individual statements
  const statements = schemaSQL
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'))

  console.log(`📝 Found ${statements.length} SQL statements to execute\n`)

  // First, check if blogs table exists
  console.log('🔍 Checking if blog tables exist...')

  const { data: existingTables, error: checkError } = await supabase
    .from('blogs')
    .select('id')
    .limit(1)

  if (!checkError) {
    console.log('✅ Blog tables already exist. Skipping schema creation.\n')
    console.log('💡 To recreate tables, drop them first:')
    console.log('   DROP TABLE IF EXISTS blog_likes CASCADE;')
    console.log('   DROP TABLE IF EXISTS blog_comments CASCADE;')
    console.log('   DROP TABLE IF EXISTS blogs CASCADE;')
    return
  }

  console.log('⚠️  Blog tables not found. Creating schema...\n')

  // Since Supabase JS client doesn't support raw SQL execution directly,
  // we need to use a different approach
  console.log('⚠️  Note: Supabase JS client cannot execute raw SQL directly.')
  console.log('📋 Please use one of these methods to apply the schema:\n')

  console.log('Method 1: Supabase Dashboard (Recommended)')
  console.log('  1. Go to https://supabase.com/dashboard')
  console.log('  2. Select your project')
  console.log('  3. Click "SQL Editor" in the sidebar')
  console.log('  4. Click "New Query"')
  console.log(`  5. Copy contents of: ${schemaPath}`)
  console.log('  6. Paste and click "Run"\n')

  console.log('Method 2: Supabase CLI')
  console.log('  1. Install: npm install -g supabase')
  console.log('  2. Link: supabase link --project-ref erofalybqrfetbxpmqwt')
  console.log(`  3. Apply: supabase db push --file ${schemaPath}\n`)

  console.log('Method 3: psql command')
  console.log('  psql "$DATABASE_URL" -f', schemaPath, '\n')

  console.log('After applying the schema, the blog system will be ready to use!')
  console.log('✨ Dashboard: /dashboard/blogs')
  console.log('✨ New Blog: /dashboard/blogs/new')
}

applySchema().catch(console.error)
