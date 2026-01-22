/**
 * Execute Schema via Supabase SQL API
 */

const https = require('https')
const fs = require('fs')

const supabaseUrl = 'https://erofalybqrfetbxpmqwt.supabase.co'
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVyb2ZhbHlicXJmZXRieHBtcXd0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzUzNTQ0MywiZXhwIjoyMDc5MTExNDQzfQ.1co_VR6kbmtW0ERv75dAEGs2SsCP0ddcA2Bb9AxSlhI'

const schema = fs.readFileSync('./supabase-schema.sql', 'utf-8')

function executeSQL(sql) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({ query: sql })

    const options = {
      hostname: 'erofalybqrfetbxpmqwt.supabase.co',
      port: 443,
      path: '/rest/v1/rpc/exec_sql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`
      }
    }

    const req = https.request(options, (res) => {
      let body = ''

      res.on('data', (chunk) => {
        body += chunk
      })

      res.on('end', () => {
        try {
          const response = JSON.parse(body)
          if (res.statusCode === 200) {
            resolve(response)
          } else {
            reject({ status: res.statusCode, body })
          }
        } catch (e) {
          reject({ status: res.statusCode, body })
        }
      })
    })

    req.on('error', reject)

    req.write(data)
    req.end()
  })
}

async function runSchema() {
  console.log('🔧 Executing schema in Supabase...')

  // Split schema into smaller chunks (by CREATE TABLE, CREATE INDEX, etc.)
  const statements = schema
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 10 && !s.startsWith('--'))

  console.log(`📝 Total statements to execute: ${statements.length}`)

  // Execute each statement
  for (let i = 0; i < statements.length; i++) {
    const statement = statements[i].substring(0, 100) + '...'
    process.stdout.write(`\n[${i+1}/${statements.length}] `)

    try {
      const result = await executeSQL(statements[i] + ';')
      process.stdout.write('✓')
    } catch (err) {
      if (err.body && err.body.includes('already exists')) {
        process.stdout.write('-')
      } else {
        console.log(`\n❌ Error:`, err.body ? err.body.substring(0, 200) : err.message)
      }
    }
  }

  console.log('\n\n✅ Schema execution complete!')
}

runSchema().catch(console.error)
