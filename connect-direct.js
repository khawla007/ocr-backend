const { Client } = require('pg')

// Supabase connection strings to try
const connections = [
  // Session pooler
  'postgresql://postgres.erofalybqrfetbxpmqwt:[PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:6543/postgres',
  // Transaction pooler
  'postgresql://postgres.erofalybqrfetbxpmqwt:[PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres',
  // Direct connection
  'postgresql://postgres.erofalybqrfetbxpmqwt:[PASSWORD]@db.erofalybqrfetbxpmqwt.supabase.co:5432/postgres'
]

console.log('❌ Cannot connect without database password.')
console.log('\n📋 MANUAL SETUP REQUIRED:')
console.log('\n1. Go to Supabase Dashboard:')
console.log('   https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/settings/database')
console.log('\n2. Find "Database Password" and click "Show"')
console.log('\n3. Then run:')
console.log('   PGPASSWORD=[your-password] node connect-with-password.js')
