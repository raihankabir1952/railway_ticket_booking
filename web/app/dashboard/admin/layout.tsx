"use client"

import { useEffect, useState } from "react"
import { LoaderCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import AdminDashboardContent from "@/components/admin/AdminDashboardContent"
import { authClient } from "@/lib/auth-client"
import { clearAuthToken } from "@/lib/api/auth-fetch"

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const [isSigningOut, setIsSigningOut] = useState(false)

  useEffect(() => {
    if (isPending || isSigningOut) return

    if (!session) {
      router.replace("/login")
      return
    }

    if (session.user.role !== "ADMIN") {
      router.replace("/")
    }
  }, [isPending, isSigningOut, router, session])

  async function handleLogout() {
    setIsSigningOut(true)

    try {
      const { error } = await authClient.signOut()

      if (error) {
        toast.error(error.message || "Could not log out.")
        setIsSigningOut(false)
        return
      }

      clearAuthToken()
      toast.success("Logged out successfully.")
      router.replace("/")
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Could not log out.",
      )
      setIsSigningOut(false)
    }
  }

  if (
    isPending ||
    !session ||
    session.user.role !== "ADMIN"
  ) {
    return (
      <div
        role="status"
        className="flex min-h-screen items-center justify-center gap-3 bg-[#F4F7FA] text-sm text-[#142B45]/70"
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-5 animate-spin motion-reduce:animate-none"
        />
        <span>Checking admin access…</span>
      </div>
    )
  }

  return (
    <AdminDashboardContent
      user={{
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }}
      onLogout={handleLogout}
    >
      {children}
    </AdminDashboardContent>
  )
}
