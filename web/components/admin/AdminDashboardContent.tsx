
"use client"

import { useState } from "react"
import AdminHeader, { type AdminProfile } from "@/components/admin/AdminHeader"
import AdminSidebar from "@/components/admin/AdminSidebar"

interface AdminDashboardContentProps {
  children: React.ReactNode
  user: AdminProfile
  onLogout: () => void
}

export default function AdminDashboardContent({
  children,
  user,
  onLogout,
}: AdminDashboardContentProps) {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#F4F7FA]">
      <div className="flex min-h-screen">
        <AdminSidebar
          isMobileOpen={isMobileSidebarOpen}
          onMobileOpenChange={setIsMobileSidebarOpen}
          onLogout={onLogout}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <AdminHeader
            user={user}
            onOpenSidebar={() => setIsMobileSidebarOpen(true)}
          />

          <main
            className="relative isolate flex-1 bg-cover bg-center bg-fixed"
            style={{
              backgroundImage: "url('/images/admin-dashboard-bg.png')",
            }}
          >
            {/* Background overlay */}
            <div className="absolute inset-0 -z-10 bg-[#0B1929]/80" />

            {/* Page content */}
            <div className="relative min-h-full">
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
