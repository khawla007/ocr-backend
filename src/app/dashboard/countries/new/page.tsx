'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function NewCountryPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    iso3: '',
    numeric_code: '',
    region: '',
    subregion: '',
    continent: '',
    is_active: true,
    requires_visa: true,
    display_order: 0,
    flag_url: ''
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      // Convert empty strings to undefined/numbers
      const payload = {
        ...formData,
        iso3: formData.iso3 || undefined,
        numeric_code: formData.numeric_code ? parseInt(formData.numeric_code) || undefined : undefined,
        region: formData.region || undefined,
        subregion: formData.subregion || undefined,
        continent: formData.continent || undefined,
        flag_url: formData.flag_url || undefined
      }

      const res = await fetch('/api/countries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to create country')
      }

      router.push('/dashboard/countries')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <Link href="/dashboard/countries" className="text-blue-600 hover:text-blue-800">
          ← Back to Countries
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Add New Country</h1>

        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            {/* Basic Info */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Country Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Code (2 letters) *
              </label>
              <input
                type="text"
                required
                maxLength={2}
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md uppercase"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ISO3 Code (3 letters)
              </label>
              <input
                type="text"
                maxLength={3}
                value={formData.iso3}
                onChange={(e) => setFormData({ ...formData, iso3: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md uppercase"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Numeric Code
              </label>
              <input
                type="number"
                value={formData.numeric_code}
                onChange={(e) => setFormData({ ...formData, numeric_code: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>

            {/* Regional Info */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Region
              </label>
              <input
                type="text"
                value={formData.region}
                onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Subregion
              </label>
              <input
                type="text"
                value={formData.subregion}
                onChange={(e) => setFormData({ ...formData, subregion: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Continent
              </label>
              <input
                type="text"
                value={formData.continent}
                onChange={(e) => setFormData({ ...formData, continent: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Display Order
              </label>
              <input
                type="number"
                value={formData.display_order}
                onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>

            {/* Flags */}
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Flag URL
              </label>
              <input
                type="url"
                value={formData.flag_url}
                onChange={(e) => setFormData({ ...formData, flag_url: e.target.value })}
                placeholder="https://example.com/flag.png"
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
          </div>

          {/* Status */}
          <div className="flex gap-6">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                className="mr-2"
              />
              <span className="text-sm font-medium text-gray-700">Active</span>
            </label>

            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.requires_visa}
                onChange={(e) => setFormData({ ...formData, requires_visa: e.target.checked })}
                className="mr-2"
              />
              <span className="text-sm font-medium text-gray-700">Requires Visa</span>
            </label>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Link
              href="/dashboard/countries"
              className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Country'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
