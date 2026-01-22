import { AuthGuard } from '@/components/auth/AuthGuard'
import { LogoutButton } from '@/components/dashboard/LogoutButton'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthGuard>
      <div className="min-h-screen bg-gray-50">
        {/* Sidebar */}
        <aside className="fixed left-0 top-0 h-full w-64 bg-white border-r border-gray-200 z-10">
          <div className="p-6 border-b border-gray-200">
            <h1 className="text-xl font-bold text-gray-900">Atlys Admin</h1>
          </div>

          <nav className="p-4">
            <ul className="space-y-1">
              <li>
                <a
                  href="/dashboard"
                  className="block px-4 py-2 rounded-md text-gray-700 hover:bg-gray-100"
                >
                  Dashboard
                </a>
              </li>
              <li>
                <a
                  href="/dashboard/applications"
                  className="block px-4 py-2 rounded-md text-gray-700 hover:bg-gray-100"
                >
                  Applications
                </a>
              </li>
              <li>
                <a
                  href="/dashboard/countries"
                  className="block px-4 py-2 rounded-md text-gray-700 hover:bg-gray-100"
                >
                  Countries
                </a>
              </li>
              <li>
                <a
                  href="/dashboard/visa-types"
                  className="block px-4 py-2 rounded-md text-gray-700 hover:bg-gray-100"
                >
                  Visa Types
                </a>
              </li>
            </ul>
          </nav>
        </aside>

        {/* Main Content */}
        <div className="ml-64">
          {/* Header */}
          <header className="bg-white border-b border-gray-200 px-6 py-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-gray-900">Admin Dashboard</h2>
              <LogoutButton />
            </div>
          </header>

          {/* Page Content */}
          <main className="p-6">
            {children}
          </main>
        </div>
      </div>
    </AuthGuard>
  )
}
