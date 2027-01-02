"use client"

import { useEffect, useState } from "react"
import { LoaderCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import OperatorHeader from "@/components/operator/OperatorHeader"
import OperatorSidebar from "@/components/operator/OperatorSidebar"
import { authClient } from "@/lib/auth-client"
import { clearAuthToken } from "@/lib/api/auth-fetch"

export default function OperatorLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)

  useEffect(() => {
    if (isPending || isSigningOut) return

    if (!session) {
      router.replace("/login")
      return
    }

    if (session.user.role !== "OPERATOR") {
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

  if (isPending || !session || session.user.role !== "OPERATOR") {
    return (
      <div
        role="status"
        className="flex min-h-screen items-center justify-center gap-3 bg-[#F4F7FA] text-sm text-[#142B45]/70"
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-5 animate-spin motion-reduce:animate-none"
        />
        <span>Checking operator access…</span>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA]">
      <div className="flex min-h-screen">
        <OperatorSidebar
          isMobileOpen={isMobileSidebarOpen}
          onMobileOpenChange={setIsMobileSidebarOpen}
          onLogout={handleLogout}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <OperatorHeader
            user={{
              name: session.user.name,
              role: session.user.role,
            }}
            onOpenSidebar={() => setIsMobileSidebarOpen(true)}
          />
          <div className="flex-1">{children}</div>
        </div>
      </div>
    </div>
  )
}
