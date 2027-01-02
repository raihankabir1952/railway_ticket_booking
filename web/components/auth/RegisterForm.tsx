
"use client"

import Image from "next/image"
import Link from "next/link"
import { useState, type FormEvent } from "react"
import { authClient } from "@/lib/auth-client"
import { clearAuthToken } from "@/lib/api/auth-fetch"
import { getReturnToFromCurrentLocation } from "@/lib/return-to"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

import {
  ArrowRight,
  Eye,
  EyeOff,
  TrainFront,
  ShieldCheck,
  Ticket,
  MapPin,
} from "lucide-react"

export default function RegisterForm() {
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();

  const formData = new FormData(e.currentTarget);

  const name = formData.get("name")?.toString().trim() ?? "";
  const email = formData.get("email")?.toString().trim() ?? "";
  const phoneNumber = formData.get("phone")?.toString().trim() ?? "";
  const password = formData.get("password")?.toString() ?? "";
  const confirmPassword = formData.get("confirmPassword")?.toString() ?? "";

  if (password !== confirmPassword) {
    toast.error("Passwords do not match.");
    return;
  }

  setIsLoading(true);

  try {
    const { error } = await authClient.signUp.email({
      name,
      email,
      password,
      phoneNumber,
    });

    if (error) {
      toast.error(error.message || "Registration failed.");
      return;
    }

    clearAuthToken();
    toast.success("Registration successful!");
    
    router.push(getReturnToFromCurrentLocation() ?? "/");

  } catch (error) {
    console.error("Registration failed:", error);
    toast.error("Something went wrong!");
  } finally {
    setIsLoading(false);
  }
};

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-[#142B45] outline-none transition placeholder:text-slate-400 focus:border-[#35C77A] focus:bg-white focus:ring-4 focus:ring-[#35C77A]/10"

  return (
    <main className="min-h-screen bg-[#F7F9FC] p-4 md:p-6">
      <div className="mx-auto grid min-h-[calc(100vh-48px)] max-w-7xl overflow-hidden rounded-[28px] bg-white shadow-xl shadow-slate-200/60 lg:grid-cols-2">

        {/* Left visual panel  */}
        <section className="relative hidden min-h-[750px] overflow-hidden bg-[#142B45] lg:block">
          <Image
            src="/images/register-train.jpg"
            alt="A modern passenger train traveling through a scenic landscape"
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
                YOUR JOURNEY STARTS HERE
              </span>

              <h1 className="text-5xl font-bold leading-[1.15] xl:text-6xl">
                Every journey
                <br />
                begins with
                <br />
                <span className="text-[#35C77A]">one ticket.</span>
              </h1>

              <p className="mt-6 max-w-sm text-base leading-7 text-white/75">
                Create your account and make your next railway journey
                simpler, smarter and more comfortable.
              </p>

              <div className="mt-10 flex flex-wrap gap-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-white/10 p-3">
                    <Ticket className="text-[#35C77A]" size={21} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Easy Booking</p>
                    <p className="text-xs text-white/60">Simple ticket booking</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-white/10 p-3">
                    <ShieldCheck className="text-[#35C77A]" size={21} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Secure Travel</p>
                    <p className="text-xs text-white/60">Reliable experience</p>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-xs tracking-wide text-white/50">
              TRAVEL SMARTER. TRAVEL WITH RAILWAY.
            </p>
          </div>
        </section>

        {/* Right registration panel */}
        <section className="flex items-center justify-center px-5 py-10 sm:px-10 lg:px-12 xl:px-16">
          <div className="w-full max-w-md">

            {/* Mobile brand */}
            <Link href="/" className="mb-9 flex items-center gap-2 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#142B45] text-white">
                <TrainFront size={22} />
              </div>
              <span className="text-xl font-bold text-[#142B45]">
                Rail<span className="text-[#35C77A]">Way.</span>
              </span>
            </Link>

            <div className="mb-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#35C77A]/10 text-[#20A965]">
                <MapPin size={23} />
              </div>

              <p className="mb-2 text-xs font-bold tracking-[0.18em] text-[#20A965]">
                CREATE YOUR ACCOUNT
              </p>

              <h2 className="text-3xl font-bold tracking-tight text-[#142B45]">
                Join the journey.
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Create your account to get started with RailWay.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">

              {/* Full name */}
              <div>
                <label htmlFor="name" className="mb-2 block text-sm font-semibold text-[#142B45]">
                  Full Name
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Enter your full name"
                  autoComplete="name"
                  required
                  className={inputClass}
                />
              </div>

              {/* Email */}
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-semibold text-[#142B45]">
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

              {/* Phone */}
              <div>
                <label htmlFor="phone" className="mb-2 block text-sm font-semibold text-[#142B45]">
                  Phone Number
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="+880 1XXXXXXXXX"
                  autoComplete="tel"
                  required
                  className={inputClass}
                />
              </div>

              {/* Password */}
              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-semibold text-[#142B45]">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className={`${inputClass} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#142B45]"
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              {/* Confirm password */}
              <div>
                <label htmlFor="confirmPassword" className="mb-2 block text-sm font-semibold text-[#142B45]">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className={`${inputClass} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#142B45]"
                  >
                    {showConfirmPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              {/* {error && (
                <p className="text-sm font-medium text-red-500">{error}</p>
              )} */}

              <button
                type="submit"
                disabled={isLoading}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#142B45] py-3.5 text-sm font-semibold text-white transition hover:bg-[#1d3b5b] hover:shadow-lg hover:shadow-[#142B45]/20 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isLoading ? "Creating Account..." : "Create Account"}

                {!isLoading && (
                  <ArrowRight
                    size={18}
                    className="transition-transform group-hover:translate-x-1"
                  />
                )}
              </button>
            </form>

            <p className="mt-7 text-center text-sm text-slate-500">
              Already have an account?{" "}
              <Link
                href="/login"
                onClick={(event) => {
                  const returnTo = getReturnToFromCurrentLocation()
                  if (!returnTo) return
                  event.preventDefault()
                  router.push(`/login?returnTo=${encodeURIComponent(returnTo)}`)
                }}
                className="font-bold text-[#20A965] transition hover:text-[#142B45]"
              >
                Sign in
              </Link>
            </p>

            <p className="mt-8 text-center text-xs text-slate-400">
              By creating an account, you agree to our Terms of Service and Privacy Policy.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
