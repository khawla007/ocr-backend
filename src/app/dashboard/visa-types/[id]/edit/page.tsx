'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

interface Country {
  id: string
  name: string
  code: string
}

interface VisaType {
  id: string
  country_id: string
  name: string
  slug: string
  description?: string
  processing_days: number
  fee_amount?: number
  fee_currency: string
  required_documents: any[]
  form_fields: Record<string, any>
  is_active: boolean
  display_order: number
}

export default function EditVisaTypePage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [fetchingCountries, setFetchingCountries] = useState(true)
  const [error, setError] = useState('')
  const [countries, setCountries] = useState<Country[]>([])

  const [formData, setFormData] = useState({
    country_id: '',
    name: '',
    slug: '',
    description: '',
    processing_days: 30,
    fee_amount: '',
    fee_currency: 'USD',
    required_documents: '[]',
    form_fields: '{}',
    is_active: true,
    display_order: 0
  })

  useEffect(() => {
    fetchCountries()
    fetchVisaType()
  }, [])

  async function fetchCountries() {
    try {
      const res = await fetch('/api/countries')
      const data = await res.json()
      setCountries(data.countries || [])
    } catch (err) {
      console.error('Failed to fetch countries:', err)
    } finally {
      setFetchingCountries(false)
    }
  }

  async function fetchVisaType() {
    try {
      const res = await fetch(`/api/visa-types/${params.id}`)
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch visa type')
      }

      const visaType: VisaType = data.visa_type
      setFormData({
        country_id: visaType.country_id,
        name: visaType.name,
        slug: visaType.slug,
        description: visaType.description || '',
        processing_days: visaType.processing_days,
        fee_amount: visaType.fee_amount?.toString() || '',
        fee_currency: visaType.fee_currency,
        required_documents: JSON.stringify(visaType.required_documents, null, 2),
        form_fields: JSON.stringify(visaType.form_fields, null, 2),
        is_active: visaType.is_active,
        display_order: visaType.display_order
      })
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)

    try {
      // Parse JSON fields
      const payload = {
        ...formData,
        fee_amount: formData.fee_amount ? parseFloat(formData.fee_amount) : undefined,
        required_documents: JSON.parse(formData.required_documents),
        form_fields: JSON.parse(formData.form_fields)
      }

      const res = await fetch(`/api/visa-types/${params.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to update visa type')
      }

      router.push('/dashboard/visa-types')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading || fetchingCountries) {
    return <div className="text-center py-12 text-gray-600">Loading...</div>
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <Link href="/dashboard/visa-types" className="text-blue-600 hover:text-blue-800">
          ← Back to Visa Types
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Edit Visa Type</h1>

        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Country Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Country *
            </label>
            <select
              required
              value={formData.country_id}
              onChange={(e) => setFormData({ ...formData, country_id: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="">Select a country</option>
              {countries.map((country) => (
                <option key={country.id} value={country.id}>
                  {country.name} ({country.code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Basic Info */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Tourist, Business, Student"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Slug *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., tourist, business, student"
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase() })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md lowercase"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Processing Days *
              </label>
              <input
                type="number"
                required
                min={1}
                value={formData.processing_days}
                onChange={(e) => setFormData({ ...formData, processing_days: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Fee Amount
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  placeholder="Amount"
                  value={formData.fee_amount}
                  onChange={(e) => setFormData({ ...formData, fee_amount: e.target.value })}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md"
                />
                <input
                  type="text"
                  placeholder="USD"
                  value={formData.fee_currency}
                  onChange={(e) => setFormData({ ...formData, fee_currency: e.target.value.toUpperCase() })}
                  className="w-20 px-3 py-2 border border-gray-300 rounded-md uppercase"
                />
              </div>
            </div>

            <div className="col-span-2">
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
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Brief description of this visa type..."
            />
          </div>

          {/* Required Documents (JSON) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Required Documents (JSON Array)
            </label>
            <textarea
              rows={3}
              value={formData.required_documents}
              onChange={(e) => setFormData({ ...formData, required_documents: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
            />
            <p className="mt-1 text-xs text-gray-500">
              Array of required document IDs/names
            </p>
          </div>

          {/* Form Fields (JSON) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Form Fields Configuration (JSON Object)
            </label>
            <textarea
              rows={5}
              value={formData.form_fields}
              onChange={(e) => setFormData({ ...formData, form_fields: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
            />
            <p className="mt-1 text-xs text-gray-500">
              Dynamic form configuration for this visa type
            </p>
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
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Link
              href="/dashboard/visa-types"
              className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
