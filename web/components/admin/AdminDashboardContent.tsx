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
    <div className="min-h-screen bg-[#f4f7f8]">
      <div className="flex min-h-screen">
        <AdminSidebar
          isMobileOpen={isMobileSidebarOpen}
          onMobileOpenChange={setIsMobileSidebarOpen}
          onLogout={onLogout}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminHeader
            user={user}
            onLogout={onLogout}
            onOpenSidebar={() => setIsMobileSidebarOpen(true)}
          />
          <div className="flex-1">{children}</div>
        </div>
      </div>
    </div>
  )
}
