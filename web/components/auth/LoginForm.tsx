
"use client"
import { useRouter } from "next/navigation"
import { authClient } from "@/lib/auth-client"
import { clearAuthToken } from "@/lib/api/auth-fetch"
import { getReturnToFromCurrentLocation } from "@/lib/return-to"
import { toast } from "sonner"
import Image from "next/image"
import Link from "next/link"
import { useState, type FormEvent } from "react"
import {
  ArrowRight,
  Eye,
  EyeOff,
  TrainFront,
  ShieldCheck,
  Ticket,
} from "lucide-react"

export default function LoginForm() {

  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const formData = new FormData(e.currentTarget)

    const email = formData.get("email")?.toString() ?? ""
    const password = formData.get("password")?.toString() ?? ""

    setIsLoading(true)

    try {
      const { error } = await authClient.signIn.email({
        email,
        password,
      })

      if (error) {
        toast.error(error.message)
        return
      }

      clearAuthToken()
      toast.success("Login successful!")
      router.push(getReturnToFromCurrentLocation() ?? "/")
    } catch {
      toast.error("Something went wrong!")
    } finally {
      setIsLoading(false)
    }
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-[#142B45] outline-none transition placeholder:text-slate-400 focus:border-[#35C77A] focus:bg-white focus:ring-4 focus:ring-[#35C77A]/10"

  return (
    <main className="min-h-screen bg-[#F7F9FC] p-4 md:p-6">
      <div className="mx-auto grid min-h-[calc(100vh-48px)] max-w-7xl overflow-hidden rounded-[28px] bg-white shadow-xl shadow-slate-200/60 lg:grid-cols-2">

        {/* Left visual panel */}
        <section className="relative hidden min-h-[650px] overflow-hidden bg-[#142B45] lg:block">
          <Image
            src="/images/register-train.jpg"
            alt="Modern passenger train traveling through a scenic landscape"
            fill
            priority
            className="object-cover"
            sizes="50vw"
          />

          <div className="absolute inset-0 bg-gradient-to-b from-[#142B45]/75 via-[#142B45]/35 to-[#142B45]/95" />

          <div className="relative z-10 flex h-full flex-col justify-between p-10 xl:p-14">

            <Link href="/" className="flex items-center gap-3 text-white">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#35C77A]">
                <TrainFront size={25} />
              </div>

              <span className="text-2xl font-bold tracking-tight">
                Rail<span className="text-[#35C77A]">Way.</span>
              </span>
            </Link>

            <div className="max-w-md text-white">
              <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-medium tracking-wider backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#35C77A]" />
                WELCOME BACK
              </span>

              <h1 className="text-5xl font-bold leading-[1.15] xl:text-6xl">
                Your next
                <br />
                journey is
                <br />
                <span className="text-[#35C77A]">waiting.</span>
              </h1>

              <p className="mt-6 max-w-sm text-base leading-7 text-white/75">
                Sign in to manage your bookings, explore destinations
                and enjoy a smoother railway travel experience.
              </p>

              <div className="mt-10 flex flex-wrap gap-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-white/10 p-3">
                    <Ticket className="text-[#35C77A]" size={21} />
                  </div>

                  <div>
                    <p className="text-sm font-semibold">Your Tickets</p>
                    <p className="text-xs text-white/60">
                      Manage your bookings
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-white/10 p-3">
                    <ShieldCheck className="text-[#35C77A]" size={21} />
                  </div>

                  <div>
                    <p className="text-sm font-semibold">Secure Access</p>
                    <p className="text-xs text-white/60">
                      Your account, protected
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-xs tracking-wide text-white/50">
              TRAVEL SMARTER. TRAVEL WITH RAILWAY.
            </p>
          </div>
        </section>

        {/* Right login panel */}
        <section className="flex items-center justify-center px-5 py-12 sm:px-10 lg:px-12 xl:px-16">
          <div className="w-full max-w-md">

            {/* Mobile brand */}
            <Link href="/" className="mb-10 flex items-center gap-2 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#142B45] text-white">
                <TrainFront size={22} />
              </div>

              <span className="text-xl font-bold text-[#142B45]">
                Rail<span className="text-[#35C77A]">Way.</span>
              </span>
            </Link>

            <div className="mb-9">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#35C77A]/10 text-[#20A965]">
                <TrainFront size={23} />
              </div>

              <p className="mb-2 text-xs font-bold tracking-[0.18em] text-[#20A965]">
                WELCOME BACK
              </p>

              <h2 className="text-3xl font-bold tracking-tight text-[#142B45]">
                Sign in to RailWay.
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Enter your credentials to access your account.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-[#142B45]"
                >
                  Email Address
                </label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  className={inputClass}
                />
              </div>

              {/* Password */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-sm font-semibold text-[#142B45]"
                  >
                    Password
                  </label>

                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-[#20A965] transition hover:text-[#142B45]"
                  >
                    Forgot password?
                  </Link>
                </div>

                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className={`${inputClass} pr-12`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-[#142B45]"
                  >
                    {showPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}
                  </button>
                </div>
              </div>

              {/* Remember me */}
              <div className="flex items-center gap-2">
                <input
                  id="remember"
                  name="remember"
                  type="checkbox"
                  className="h-4 w-4 cursor-pointer accent-[#35C77A]"
                />

                <label
                  htmlFor="remember"
                  className="cursor-pointer text-sm text-slate-500"
                >
                  Remember me
                </label>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={isLoading}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#142B45] py-3.5 text-sm font-semibold text-white transition hover:bg-[#1d3b5b] hover:shadow-lg hover:shadow-[#142B45]/20 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isLoading ? "Signing In..." : "Sign In"}

                {!isLoading && (
                  <ArrowRight
                    size={18}
                    className="transition-transform group-hover:translate-x-1"
                  />
                )}
              </button>
            </form>

            <p className="mt-8 text-center text-sm text-slate-500">
              Don&apos;t have an account?{" "}
              <Link
                href="/register"
                onClick={(event) => {
                  const returnTo = getReturnToFromCurrentLocation()
                  if (!returnTo) return
                  event.preventDefault()
                  router.push(
                    `/register?returnTo=${encodeURIComponent(returnTo)}`,
                  )
                }}
                className="font-bold text-[#20A965] transition hover:text-[#142B45]"
              >
                Create Account
              </Link>
            </p>

            <p className="mt-10 text-center text-xs text-slate-400">
              Secure railway booking experience by RailWay.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
