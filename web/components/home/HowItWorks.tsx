
"use client"

import {
  Search,
  TrainFront,
  ClipboardCheck,
  CreditCard,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"

const steps = [
  {
    number: "01",
    title: "Search Your Journey",
    description:
      "Enter your departure station, destination and preferred travel date to discover available trains.",
    icon: Search,
    tag: "Find your route",
  },
  {
    number: "02",
    title: "Choose Your Train",
    description:
      "Explore available trains, compare departure times and fares, and choose the journey that suits you.",
    icon: TrainFront,
    tag: "Explore options",
  },
  {
    number: "03",
    title: "Confirm Booking",
    description:
      "Select how many tickets you need and review your booking details before proceeding.",
    icon: ClipboardCheck,
    tag: "Secure your seat",
  },
  {
    number: "04",
    title: "Pay & Get Ticket",
    description:
      "Complete your payment securely and access your confirmed ticket from your dashboard.",
    icon: CreditCard,
    tag: "Ready to travel",
  },
]

export default function HowItWorks() {
  const shouldReduceMotion = useReducedMotion() ?? false

  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="relative isolate overflow-hidden bg-[#0B1929] py-20 sm:py-24 lg:py-28"
    >
      {/* Background decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-48 -right-40 size-[550px] rounded-full bg-[#35C77A]/10 blur-[110px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -left-40 size-[500px] rounded-full bg-[#2474A8]/15 blur-[110px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            "radial-gradient(#FFFFFF 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Heading */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.65 }}
          className="mx-auto mb-16 max-w-2xl text-center"
        >
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#35C77A]/25 bg-[#35C77A]/10 px-4 py-2 text-xs font-bold tracking-[0.14em] text-[#62E69B]">
            <span className="size-2 rounded-full bg-[#35C77A] shadow-[0_0_12px_#35C77A]" />
            YOUR JOURNEY STARTS HERE
          </div>

          <h2
            id="how-it-works-heading"
            className="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl lg:text-5xl"
          >
            Travel Made
            <span className="text-[#35C77A]"> Simple.</span>
            <br />
            Booking Made Easy.
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-slate-400 sm:text-base">
            From searching your train to receiving your ticket,
            everything you need is just a few simple steps away.
          </p>
        </motion.div>

        {/* Steps */}
        <div className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

          {/* Connecting line */}
          <div
            aria-hidden="true"
            className="absolute top-[44px] right-[12%] left-[12%] hidden border-t-2 border-dashed border-[#35C77A]/30 lg:block"
          />

          {steps.map((step, index) => {
            const Icon = step.icon

            return (
              <motion.div
                key={step.number}
                initial={
                  shouldReduceMotion
                    ? false
                    : { opacity: 0, y: 28 }
                }
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{
                  duration: 0.55,
                  delay: shouldReduceMotion ? 0 : index * 0.12,
                }}
                className="group relative"
              >
                <div className="flex h-full flex-col rounded-2xl border border-white/[0.09] bg-[#142B45]/80 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.15)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-2 hover:border-[#35C77A]/40 hover:bg-[#193651] hover:shadow-[0_20px_50px_rgba(0,0,0,0.25)] sm:p-7">

                  {/* Number and icon */}
                  <div className="mb-8 flex items-center justify-between">
                    <span className="text-sm font-bold tracking-[0.16em] text-[#35C77A]">
                      STEP {step.number}
                    </span>

                    <div className="relative z-10 flex size-[58px] items-center justify-center rounded-2xl border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#35C77A] transition-all duration-300 group-hover:border-[#35C77A] group-hover:bg-[#35C77A] group-hover:text-[#0B1929]">
                      <Icon size={25} strokeWidth={1.8} />
                    </div>
                  </div>

                  {/* Content */}
                  <h3 className="text-lg font-bold text-white sm:text-xl">
                    {step.title}
                  </h3>

                  <p className="mt-3 flex-1 text-sm leading-7 text-slate-400">
                    {step.description}
                  </p>

                  {/* Bottom tag */}
                  <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
                    <span className="text-xs font-semibold text-slate-400">
                      {step.tag}
                    </span>

                    <ArrowUpRight
                      size={18}
                      className="text-[#35C77A] transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1"
                    />
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>

        {/* Bottom message */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-14 flex flex-col items-center justify-center gap-3 text-center sm:flex-row"
        >
          <CheckCircle2 className="size-5 text-[#35C77A]" />

          <p className="text-sm font-medium text-slate-300">
            That&apos;s it! Your next journey is just a few clicks away.
          </p>
        </motion.div>

      </div>
    </section>
  )
}
