const https = require('https')
const fs = require('fs')

const supabaseUrl = 'erofalybqrfetbxpmqwt.supabase.co'
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVyb2ZhbHlicXJmZXRieHBtcXd0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzUzNTQ0MywiZXhwIjoyMDc5MTExNDQzfQ.1co_VR6kbmtW0ERv75dAEGs2SsCP0ddcA2Bb9AxSlhI'

const schema = fs.readFileSync('./supabase-schema.sql', 'utf-8')

function executeSQL(sql) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({ query: sql })

    const options = {
      hostname: supabaseUrl,
      port: 443,
      path: '/rest/v1/rpc/exec_sql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`,
        'Content-Length': Buffer.byteLength(data)
      }
    }

    const req = https.request(options, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        if (res.statusCode === 200 || res.statusCode === 201) {
          resolve(body)
        } else {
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
  console.log('🔧 Executing schema in Supabase...\n')

  // Split schema into individual statements
  const statements = schema
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 10 && !s.startsWith('--') && !s.startsWith('CREATE EXTENSION'))

  // Add extension separately
  const extensionStatement = schema.match(/CREATE EXTENSION[^;]+;/)?.[0]
  
  let successCount = 0
  let errorCount = 0

  // Try executing the entire schema as one batch first
  console.log('📝 Attempting to execute full schema...')
  
  try {
    // Try Supabase Management API v1
    const result = await executeViaManagementAPI(schema)
    console.log('✅ Schema executed successfully!')
    successCount++
  } catch (err) {
    console.log('⚠️  Batch execution failed, trying statement by statement...\n')
    
    // Execute statement by statement
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i].substring(0, 80) + '...'
      process.stdout.write(`[${i+1}/${statements.length}] `)
      
      try {
        await executeSQL(statements[i] + ';')
        process.stdout.write('✓\n')
        successCount++
      } catch (err) {
        if (err.body && err.body.includes('already exists')) {
          process.stdout.write('- (exists)\n')
          successCount++
        } else {
          process.stdout.write('✗\n')
          errorCount++
        }
      }
    }
  }

  console.log(`\n✅ Done! Success: ${successCount}, Errors: ${errorCount}`)
}

function executeViaManagementAPI(sql) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({ sql })
    
    const options = {
      hostname: 'api.supabase.com',
      port: 443,
      path: '/v1/projects/erofalybqrfetbxpmqwt/sql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceRoleKey}`,
        'Content-Length': Buffer.byteLength(data)
      }
    }

    const req = https.request(options, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        if (res.statusCode === 200 || res.statusCode === 201) {
          resolve(body)
        } else {
          reject({ status: res.statusCode, body })
        }
      })
    })

    req.on('error', reject)
    req.write(data)
    req.end()
  })
}

runSchema().catch(console.error)
