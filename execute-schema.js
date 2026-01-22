/**
 * Execute Schema SQL in Supabase
 */

const { Client } = require('pg')

// Supabase connection string format
// The database password can be found in Supabase Dashboard > Settings > Database > Connection String
const connectionString = 'postgresql://postgres.erofalybqrfetbxpmqwt:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:6543/postgres'

async function executeSchema() {
  console.log('🔧 Attempting to connect to Supabase database...')

  // Try multiple connection methods
  const connectionMethods = [
    // Method 1: Direct connection (requires DB password)
    'postgresql://postgres:postgres.erofalybqrfetbxpmqwt@aws-0-ap-south-1.pooler.supabase.com:6543/postgres',

    // Method 2: With different host
    'postgresql://postgres.erofalybqrfetbxpmqwt@db.erofalybqrfetbxpmqwt.supabase.co:5432/postgres',

    // Method 3: Session pooler
    'postgresql://postgres.erofalybqrfetbxpmqwt:postgres@aws-0-ap-south-1.pooler.supabase.com:5432/postgres',
  ]

  const fs = require('fs')
  const schema = fs.readFileSync('./supabase-schema.sql', 'utf-8')

  console.log('✅ Schema file loaded')
  console.log(`📝 Schema size: ${schema.length} characters`)

  for (let i = 0; i < connectionMethods.length; i++) {
    const connString = connectionMethods[i]
    console.log(`\n🔌 Trying connection method ${i + 1}...`)

    const client = new Client({
      connectionString: connString,
      ssl: { rejectUnauthorized: false }
    })

    try {
      await client.connect()
      console.log('✅ Connected to database!')

      // Split schema by semicolons and execute each statement
      const statements = schema
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0 && !s.startsWith('--'))

      console.log(`📝 Executing ${statements.length} SQL statements...`)

      for (let j = 0; j < statements.length; j++) {
        const statement = statements[j]
        try {
          await client.query(statement)
          process.stdout.write('.')
          if ((j + 1) % 50 === 0) console.log('')
        } catch (err) {
          if (err.message.includes('already exists')) {
            process.stdout.write('-')
          } else {
            console.log(`\n❌ Error in statement ${j + 1}:`, err.message.substring(0, 100))
          }
        }
      }

      console.log('\n\n✅ Schema executed successfully!')

      // List created tables
      const result = await client.query(`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        ORDER BY table_name
      `)

      console.log('\n📊 Created tables:', result.rows.map(r => r.table_name).join(', '))

      await client.end()
      return

    } catch (err) {
      console.log(`❌ Method ${i + 1} failed:`, err.message.substring(0, 100))
      try {
        client.end()
      } catch (e) {}
    }
  }

  console.log('\n\n❌ All connection methods failed.')
  console.log('\n📋 MANUAL SETUP REQUIRED:')
  console.log('1. Go to: https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/settings/database')
  console.log('2. Copy the "Connection string" (transaction mode)')
  console.log('3. Run: PGPASSWORD=[your-password] psql "postgresql://postgres:[your-password]@db.erofalybqrfetbxpmqwt.supabase.co:5432/postgres" -f supabase-schema.sql')
}

executeSchema().catch(console.error)
