'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

interface VisaType {
  id: string
  name: string
  slug: string
  description?: string
  processing_days: number
  fee_amount?: number
  fee_currency: string
  country_id: string
  countries: {
    name: string
    code: string
  }
  is_active: boolean
  display_order: number
}

export function VisaTypesList() {
  const [visaTypes, setVisaTypes] = useState<VisaType[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterCountry, setFilterCountry] = useState('')

  useEffect(() => {
    fetchVisaTypes()
  }, [search, filterCountry])

  async function fetchVisaTypes() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.set('search', search)
      if (filterCountry) params.set('country_id', filterCountry)

      const res = await fetch(`/api/visa-types?${params}`)
      const data = await res.json()
      setVisaTypes(data.visa_types || [])
    } catch (error) {
      console.error('Failed to fetch visa types:', error)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Are you sure you want to delete this visa type?')) return

    try {
      const res = await fetch(`/api/visa-types/${id}`, { method: 'DELETE' })
      if (res.ok) {
        fetchVisaTypes()
      } else {
        const data = await res.json()
        alert(data.error || 'Failed to delete visa type')
      }
    } catch (error) {
      console.error('Failed to delete visa type:', error)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-900">Visa Types</h1>
        <Link
          href="/dashboard/visa-types/new"
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Add Visa Type
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4 space-y-4">
        <div className="flex gap-4">
          <input
            type="text"
            placeholder="Search by name or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md"
          />
          <input
            type="text"
            placeholder="Filter by country ID..."
            value={filterCountry}
            onChange={(e) => setFilterCountry(e.target.value)}
            className="w-64 px-3 py-2 border border-gray-300 rounded-md"
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-12 text-gray-600">Loading...</div>
      ) : visaTypes.length === 0 ? (
        <div className="text-center py-12 text-gray-600">
          No visa types found. Create your first visa type to get started.
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Country
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Slug
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Processing Days
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Fee
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Status
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {visaTypes.map((visaType) => (
                <tr key={visaType.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {visaType.countries.name}
                      </div>
                      <div className="text-sm text-gray-500">
                        {visaType.countries.code}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900">
                    {visaType.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                    <code className="text-xs bg-gray-100 px-2 py-1 rounded">
                      {visaType.slug}
                    </code>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                    {visaType.processing_days} days
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                    {visaType.fee_amount
                      ? `${visaType.fee_currency} ${visaType.fee_amount}`
                      : '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 text-xs rounded-full ${
                        visaType.is_active
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {visaType.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <Link
                      href={`/dashboard/visa-types/${visaType.id}/edit`}
                      className="text-blue-600 hover:text-blue-900 mr-4"
                    >
                      Edit
                    </Link>
                    <button
                      onClick={() => handleDelete(visaType.id)}
                      className="text-red-600 hover:text-red-900"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default function VisaTypesPage() {
  return <VisaTypesList />
}
