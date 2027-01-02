
"use client"

import { useEffect, useState } from "react"
import { LoaderCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import PassengerSidebar from "@/components/passenger/PassengerSidebar"
import { authClient } from "@/lib/auth-client"
import { clearAuthToken } from "@/lib/api/auth-fetch"
import PassengerHeader from "@/components/passenger/PassengerHeader"

export default function PassengerLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    const router = useRouter()
    const { data: session, isPending } = authClient.useSession()
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
    const [isSigningOut, setIsSigningOut] = useState(false)

    useEffect(() => {
        if (isPending || isSigningOut) return

        if (!session) {
            router.replace("/login")
            return
        }

        if (session.user.role !== "PASSENGER") {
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

    if (isPending || isSigningOut || !session || session.user.role !== "PASSENGER") {
        return (
            <div
                role="status"
                className="flex min-h-screen items-center justify-center gap-3 bg-[#F4F7FA] text-sm text-[#142B45]/70"
            >
                <LoaderCircle
                    aria-hidden="true"
                    className="size-5 animate-spin motion-reduce:animate-none"
                />
                <span>Checking passenger access…</span>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-[#F4F7FA]">
            <div className="flex min-h-screen">
                <PassengerSidebar
                    isMobileOpen={isMobileSidebarOpen}
                    onMobileOpenChange={setIsMobileSidebarOpen}
                    onLogout={handleLogout}
                />

                <div className="flex min-w-0 flex-1 flex-col">
                    <PassengerHeader
                        user={{
                            name: session.user.name,
                            role: session.user.role,
                        }}
                        onOpenSidebar={() => setIsMobileSidebarOpen(true)}
                    />

                    <main className="min-w-0 flex-1">
                        {children}
                    </main>
                </div>
            </div>
        </div>
    )
}
