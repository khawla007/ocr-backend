const https = require('https')
const fs = require('fs')

const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVyb2ZhbHlicXJmZXRieHBtcXd0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzUzNTQ0MywiZXhwIjoyMDc5MTExNDQzfQ.1co_VR6kbmtW0ERv75dAEGs2SsCP0ddcA2Bb9AxSlhI'
const projectId = 'erofalybqrfetbxpmqwt'

// Read the schema
const schema = fs.readFileSync('./supabase-schema.sql', 'utf-8')

function executeViaAPI(sql) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({ query: sql })

    const options = {
      hostname: `${projectId}.supabase.co`,
      port: 443,
      path: '/rest/v1/rpc/exec',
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
        console.log('Status:', res.statusCode)
        console.log('Response:', body.substring(0, 500))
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

// Try creating just the user_roles table using a direct SQL call
const createUserRolesSQL = `
CREATE TABLE IF NOT EXISTS user_roles (
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('admin', 'vendor', 'applicant')),
    permissions JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
`

async function main() {
  console.log('🔧 Creating user_roles table...')
  
  try {
    await executeViaAPI(createUserRolesSQL)
    console.log('✅ user_roles table created!')
  } catch (err) {
    console.log('❌ Error:', err.body || err.message)
  }
}

main()
