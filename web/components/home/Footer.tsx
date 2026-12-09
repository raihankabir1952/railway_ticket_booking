
"use client"

import Link from "next/link"
import {
  TrainFront,
  MapPin,
  Mail,
  Phone,
  ArrowUpRight,
  Globe,
  MessageCircle,
} from "lucide-react"

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "Search Trains", href: "/trains" },
  { label: "About Us", href: "/about" },
  { label: "Contact", href: "/contact" },
]

const passengerLinks = [
  { label: "My Bookings", href: "/dashboard/passenger/bookings" },
  { label: "My Tickets", href: "/dashboard/passenger/tickets" },
  { label: "My Payments", href: "/dashboard/passenger/payments" },
  { label: "My Profile", href: "/dashboard/passenger/profile" },
]

const socialLinks = [
  {
    icon: Globe,
    href: "https://facebook.com",
    label: "Website",
  },
  {
    icon: MessageCircle,
    href: "https://instagram.com",
    label: "Social",
  },
  {
    icon: Mail,
    href: "mailto:support@railway.com",
    label: "Email",
  },
]

export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-[#0B1929] text-white">
      {/* Background decoration */}
      <div className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-[#35C77A]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-blue-500/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl px-6 pt-16 sm:px-8 lg:px-10">

        {/* Main footer */}
        <div className="grid grid-cols-1 gap-12 border-b border-white/10 pb-14 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">

          {/* Brand */}
          <div>
            <Link href="/" className="group inline-flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#35C77A] text-[#0B1929] transition-transform duration-300 group-hover:rotate-[-8deg]">
                <TrainFront size={26} strokeWidth={2.5} />
              </div>

              <span className="text-2xl font-bold tracking-tight">
                Rail<span className="text-[#35C77A]">Way</span>
              </span>
            </Link>

            <p className="mt-6 max-w-xs text-sm leading-7 text-slate-400">
              Making train travel easier, smarter and more convenient.
              Book your journey with confidence and enjoy a better
              travel experience.
            </p>

            {/* Social links */}
            <div className="mt-7 flex items-center gap-3">
              {socialLinks.map((social) => {
                const Icon = social.icon

                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition-all duration-300 hover:border-[#35C77A] hover:bg-[#35C77A] hover:text-[#0B1929]"
                  >
                    <Icon size={18} />
                  </a>
                )
              })}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-base font-semibold">
              Quick Links
            </h3>

            <div className="mt-6 flex flex-col gap-4">
              {quickLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="group flex w-fit items-center gap-2 text-sm text-slate-400 transition-colors hover:text-[#35C77A]"
                >
                  <span>{link.label}</span>

                  <ArrowUpRight
                    size={14}
                    className="opacity-0 transition-all group-hover:translate-x-1 group-hover:opacity-100"
                  />
                </Link>
              ))}
            </div>
          </div>

          {/* Passenger links */}
          <div>
            <h3 className="text-base font-semibold">
              For Passengers
            </h3>

            <div className="mt-6 flex flex-col gap-4">
              {passengerLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="group flex w-fit items-center gap-2 text-sm text-slate-400 transition-colors hover:text-[#35C77A]"
                >
                  <span>{link.label}</span>

                  <ArrowUpRight
                    size={14}
                    className="opacity-0 transition-all group-hover:translate-x-1 group-hover:opacity-100"
                  />
                </Link>
              ))}
            </div>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-base font-semibold">
              Get In Touch
            </h3>

            <p className="mt-6 text-sm leading-7 text-slate-400">
              Have questions about your journey? We are here to help.
            </p>

            <div className="mt-6 flex flex-col gap-5">

              {/* Location */}
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[#35C77A]">
                  <MapPin size={18} />
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Location
                  </p>
                  <p className="mt-1 text-sm text-slate-300">
                    Dhaka, Bangladesh
                  </p>
                </div>
              </div>

              {/* Email */}
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[#35C77A]">
                  <Mail size={18} />
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Email
                  </p>

                  <a
                    href="mailto:support@railway.com"
                    className="mt-1 block text-sm text-slate-300 transition-colors hover:text-[#35C77A]"
                  >
                    support@railway.com
                  </a>
                </div>
              </div>

              {/* Phone */}
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[#35C77A]">
                  <Phone size={18} />
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Phone
                  </p>

                  <p className="mt-1 text-sm text-slate-300">
                    +880 1XXXXXXXXX
                  </p>
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-center justify-between gap-4 py-7 text-center sm:flex-row sm:text-left">

          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} RailWay. All rights reserved.
          </p>

          <div className="flex items-center gap-6 text-xs text-slate-500">
            <Link
              href="/privacy"
              className="transition-colors hover:text-[#35C77A]"
            >
              Privacy Policy
            </Link>

            <Link
              href="/terms"
              className="transition-colors hover:text-[#35C77A]"
            >
              Terms & Conditions
            </Link>
          </div>

          <p className="text-xs text-slate-500">
            Made for better journeys{" "}
            <span className="text-[#35C77A]">♥</span>
          </p>

        </div>
      </div>
    </footer>
  )
}
