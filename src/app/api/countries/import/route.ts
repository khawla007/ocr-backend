import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { countrySchema } from '@/lib/validations'

// POST /api/countries/import - Import countries from CSV
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      )
    }

    // Parse CSV
    const text = await file.text()
    const lines = text.split('\n').filter(line => line.trim())
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase())
    const rows = lines.slice(1)

    const results = {
      success: 0,
      failed: 0,
      errors: [] as string[]
    }

    for (let i = 0; i < rows.length; i++) {
      try {
        const values = rows[i].split(',').map(v => v.trim())
        const countryData: any = {}

        headers.forEach((header, index) => {
          countryData[header] = values[index]
        })

        // Validate and insert
        const validated = countrySchema.parse(countryData)

        const { error } = await supabase
          .from('countries')
          .insert({
            ...validated,
            created_by: user.id
          })

        if (error) {
          if (error.code === '23505') { // Unique violation
            results.failed++
            results.errors.push(`Row ${i + 1}: Duplicate code`)
          } else {
            throw error
          }
        } else {
          results.success++
        }
      } catch (err: any) {
        results.failed++
        results.errors.push(`Row ${i + 1}: ${err.message}`)
      }
    }

    return NextResponse.json({ results })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to import countries' },
      { status: error.cause?.status || 500 }
    )
  }
}
