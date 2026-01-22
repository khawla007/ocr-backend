import { getServerUser } from '@/lib/middleware'
import { createAdminClient, createServerClient } from '@/lib/supabase-server'

async function getDashboardStats() {
  try {
    const user = await getServerUser()
    if (!user) {
      return null
    }

    // Verify user has admin role
    if (!user.user_roles?.role || user.user_roles.role !== 'admin') {
      return null
    }

    const supabase = createAdminClient()

    // Get statistics
    const [
      { count: totalApplications },
      { count: pendingApplications },
      { count: approvedApplications },
      { count: activeCountries },
      { count: totalVisaTypes }
    ] = await Promise.all([
      supabase.from('applications').select('*', { count: 'exact', head: true }),
      supabase.from('applications').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('applications').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
      supabase.from('countries').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabase.from('visa_types').select('*', { count: 'exact', head: true }).eq('is_active', true)
    ])

    return {
      totalApplications: totalApplications || 0,
      pendingApplications: pendingApplications || 0,
      approvedApplications: approvedApplications || 0,
      activeCountries: activeCountries || 0,
      totalVisaTypes: totalVisaTypes || 0
    }
  } catch (error) {
    console.error('Error fetching stats:', error)
    return null
  }
}

export default async function DashboardPage() {
  const stats = await getDashboardStats()

  const statCards = [
    { label: 'Total Applications', value: stats?.totalApplications?.toString() || '0' },
    { label: 'Pending', value: stats?.pendingApplications?.toString() || '0' },
    { label: 'Approved', value: stats?.approvedApplications?.toString() || '0' },
    { label: 'Active Countries', value: stats?.activeCountries?.toString() || '0' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-2">Welcome to the Atlys Admin Dashboard</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => (
          <div key={stat.label} className="bg-white rounded-lg shadow p-6">
            <div className="text-sm text-gray-600">{stat.label}</div>
            <div className="text-3xl font-bold text-gray-900 mt-2">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Quick Links</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a
            href="/dashboard/applications"
            className="p-4 border border-gray-200 rounded-lg hover:border-blue-500 transition-colors"
          >
            <div className="font-medium">View Applications</div>
            <div className="text-sm text-gray-600 mt-1">Manage visa applications</div>
          </a>
          <a
            href="/dashboard/countries"
            className="p-4 border border-gray-200 rounded-lg hover:border-blue-500 transition-colors"
          >
            <div className="font-medium">Manage Countries</div>
            <div className="text-sm text-gray-600 mt-1">Add or edit countries</div>
          </a>
          <a
            href="/dashboard/visa-types"
            className="p-4 border border-gray-200 rounded-lg hover:border-blue-500 transition-colors"
          >
            <div className="font-medium">Visa Types</div>
            <div className="text-sm text-gray-600 mt-1">Configure visa options</div>
          </a>
        </div>
      </div>
    </div>
  )
}
