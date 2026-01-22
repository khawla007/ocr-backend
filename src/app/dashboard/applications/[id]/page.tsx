'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

interface Note {
  id: string
  note: string
  is_internal: boolean
  created_at: string
  users?: {
    email: string
    name?: string
  }
}

interface Log {
  id: string
  old_status: string
  new_status: string
  change_reason?: string
  created_at: string
}

interface Application {
  id: string
  first_name: string
  last_name: string
  email: string
  phone: string
  date_of_birth: string
  passport_number: string
  nationality: string
  address: string
  visa_type: string
  destination_country: string
  purpose: string
  travel_date: string
  duration: string
  status: string
  submitted_at: string
  ocr_data?: any
  countries?: {
    name: string
    code: string
  }
}

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  under_review: 'bg-blue-100 text-blue-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  additional_info_required: 'bg-orange-100 text-orange-800'
}

const statusLabels: Record<string, string> = {
  pending: 'Pending',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
  additional_info_required: 'Additional Info Required'
}

type TabType = 'details' | 'notes' | 'history'

export default function ApplicationDetailPage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<TabType>('details')
  const [application, setApplication] = useState<Application | null>(null)
  const [notes, setNotes] = useState<Note[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [newNote, setNewNote] = useState('')
  const [newStatus, setNewStatus] = useState('')
  const [statusReason, setStatusReason] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    fetchApplicationDetails()
  }, [])

  async function fetchApplicationDetails() {
    try {
      const res = await fetch(`/api/applications/${params.id}`)
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch application')
      }

      setApplication(data.application)
      setNotes(data.notes || [])
      setLogs(data.logs || [])
      setNewStatus(data.application.status)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleStatusUpdate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)

    try {
      const res = await fetch(`/api/applications/${params.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, reason: statusReason })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to update status')
      }

      await fetchApplicationDetails()
      setStatusReason('')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault()
    if (!newNote.trim()) return

    try {
      const res = await fetch(`/api/applications/${params.id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: newNote, is_internal: true })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to add note')
      }

      setNotes([data.note, ...notes])
      setNewNote('')
    } catch (err: any) {
      setError(err.message)
    }
  }

  if (loading) {
    return <div className="text-center py-12 text-gray-600">Loading...</div>
  }

  if (!application) {
    return (
      <div className="text-center py-12 text-gray-600">
        Application not found
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-4 mb-2">
            <Link
              href="/dashboard/applications"
              className="text-blue-600 hover:text-blue-800"
            >
              ← Back to Applications
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            {application.first_name} {application.last_name}
          </h1>
          <p className="text-gray-600">{application.email}</p>
        </div>
        <span
          className={`px-3 py-1 text-sm rounded-full ${
            statusColors[application.status] || 'bg-gray-100 text-gray-800'
          }`}
        >
          {statusLabels[application.status] || application.status}
        </span>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex gap-8">
          {(['details', 'notes', 'history'] as TabType[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-4 px-1 border-b-2 font-medium text-sm capitalize ${
                activeTab === tab
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab === 'notes' ? `Notes (${notes.length})` : tab}
            </button>
          ))}
        </nav>
      </div>

      {/* Details Tab */}
      {activeTab === 'details' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Personal Information */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Personal Information
            </h2>
            <dl className="space-y-3">
              <div>
                <dt className="text-sm font-medium text-gray-500">Full Name</dt>
                <dd className="text-sm text-gray-900">
                  {application.first_name} {application.last_name}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Email</dt>
                <dd className="text-sm text-gray-900">{application.email}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Phone</dt>
                <dd className="text-sm text-gray-900">{application.phone}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Date of Birth</dt>
                <dd className="text-sm text-gray-900">
                  {new Date(application.date_of_birth).toLocaleDateString()}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Passport Number</dt>
                <dd className="text-sm text-gray-900">{application.passport_number}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Nationality</dt>
                <dd className="text-sm text-gray-900">{application.nationality}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Address</dt>
                <dd className="text-sm text-gray-900">{application.address}</dd>
              </div>
            </dl>
          </div>

          {/* Visa Details */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Visa Details
            </h2>
            <dl className="space-y-3">
              <div>
                <dt className="text-sm font-medium text-gray-500">Visa Type</dt>
                <dd className="text-sm text-gray-900 capitalize">
                  {application.visa_type.replace('_', ' ')}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Destination</dt>
                <dd className="text-sm text-gray-900">
                  {application.countries?.name || application.destination_country}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Purpose</dt>
                <dd className="text-sm text-gray-900">{application.purpose}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Travel Date</dt>
                <dd className="text-sm text-gray-900">
                  {new Date(application.travel_date).toLocaleDateString()}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Duration</dt>
                <dd className="text-sm text-gray-900">{application.duration}</dd>
              </div>
            </dl>
          </div>

          {/* Status Update */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Update Status
            </h2>
            <form onSubmit={handleStatusUpdate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  required
                >
                  <option value="pending">Pending</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="additional_info_required">Additional Info Required</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason (optional)
                </label>
                <textarea
                  rows={3}
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="Reason for status change..."
                />
              </div>
              <button
                type="submit"
                disabled={saving || newStatus === application.status}
                className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Updating...' : 'Update Status'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Notes Tab */}
      {activeTab === 'notes' && (
        <div className="space-y-6">
          {/* Add Note */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Add Note</h2>
            <form onSubmit={handleAddNote} className="space-y-4">
              <textarea
                rows={3}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder="Enter your note..."
                required
              />
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Add Note
              </button>
            </form>
          </div>

          {/* Notes List */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Notes History
            </h2>
            {notes.length === 0 ? (
              <p className="text-gray-500">No notes yet.</p>
            ) : (
              <div className="space-y-4">
                {notes.map((note) => (
                  <div
                    key={note.id}
                    className="border border-gray-200 rounded-md p-4"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-sm font-medium text-gray-900">
                        {note.users?.name || note.users?.email || 'Unknown'}
                      </span>
                      <span className="text-xs text-gray-500">
                        {new Date(note.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700">{note.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Status History
          </h2>
          {logs.length === 0 ? (
            <p className="text-gray-500">No status changes yet.</p>
          ) : (
            <div className="space-y-4">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="border border-gray-200 rounded-md p-4"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-1 text-xs rounded ${
                          statusColors[log.old_status] || 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {statusLabels[log.old_status] || log.old_status}
                      </span>
                      <span className="text-gray-500">→</span>
                      <span
                        className={`px-2 py-1 text-xs rounded ${
                          statusColors[log.new_status] || 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {statusLabels[log.new_status] || log.new_status}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                  {log.change_reason && (
                    <p className="text-sm text-gray-600 mt-2">
                      Reason: {log.change_reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
