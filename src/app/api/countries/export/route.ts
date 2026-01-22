import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'

// GET /api/countries/export - Export countries to CSV
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()
    const { searchParams } = new URL(request.url)

    const isActive = searchParams.get('isActive')

    let query = supabase
      .from('countries')
      .select('*')
      .order('name', { ascending: true })

    if (isActive !== null) {
      query = query.eq('is_active', isActive === 'true')
    }

    const { data, error } = await query

    if (error) throw error

    // Convert to CSV
    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: 'No countries to export' },
        { status: 404 }
      )
    }

    const headers = [
      'Name',
      'Code',
      'ISO3',
      'Numeric Code',
      'Region',
      'Subregion',
      'Continent',
      'Is Active',
      'Requires Visa',
      'Display Order',
      'Flag URL'
    ]

    const csvRows = data.map(country => [
      country.name,
      country.code,
      country.iso3 || '',
      country.numeric_code || '',
      country.region || '',
      country.subregion || '',
      country.continent || '',
      country.is_active ? 'Yes' : 'No',
      country.requires_visa ? 'Yes' : 'No',
      country.display_order,
      country.flag_url || ''
    ])

    const csvContent = [
      headers.join(','),
      ...csvRows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n')

    return new NextResponse(csvContent, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="countries-${Date.now()}.csv"`
      }
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to export countries' },
      { status: error.cause?.status || 500 }
    )
  }
}
