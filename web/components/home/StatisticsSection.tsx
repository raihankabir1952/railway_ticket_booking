
"use client"

import { motion, useReducedMotion } from "framer-motion"
import { useEffect, useState } from "react"
import {
  TrainFront,
  Users,
  Route,
  TrendingUp,
  RefreshCw,
} from "lucide-react"
import { getStatistics } from "@/lib/api/statistics"

interface Statistics {
  totalTrains: number
  totalRoutes: number
  totalPassengers: number
}

function NumberCounter({ target }: { target: number }) {
  const [value, setValue] = useState(0)
  const reducedMotion = useReducedMotion() ?? false

  useEffect(() => {
    if (reducedMotion) return

    let animationFrame = 0
    const startTime = performance.now()
    const duration = 1400

    function animate(currentTime: number) {
      const progress = Math.min((currentTime - startTime) / duration, 1)
      const easedProgress = 1 - Math.pow(1 - progress, 3)

      setValue(Math.round(target * easedProgress))

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate)
      }
    }

    animationFrame = requestAnimationFrame(animate)

    return () => cancelAnimationFrame(animationFrame)
  }, [target, reducedMotion])

  const displayedValue = reducedMotion ? target : value

  return (
    <span className="tabular-nums text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
      {displayedValue.toLocaleString()}
      <span className="ml-1 text-[#35C77A]">+</span>
    </span>
  )
}

const statisticItems = [
  {
    key: "totalTrains",
    label: "Total Trains",
    description: "Trains in our network",
    icon: TrainFront,
    iconColor: "text-[#35C77A]",
    iconBg: "bg-[#35C77A]/10",
  },
  {
    key: "totalRoutes",
    label: "Total Routes",
    description: "Unique railway connections",
    icon: Route,
    iconColor: "text-blue-400",
    iconBg: "bg-blue-400/10",
  },
  {
    key: "totalPassengers",
    label: "Total Passengers",
    description: "Registered passengers",
    icon: Users,
    iconColor: "text-purple-400",
    iconBg: "bg-purple-400/10",
  },
] as const

function LoadingCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-white/10 bg-[#142B45]/70 p-7">
      <div className="mb-7 size-12 rounded-xl bg-white/10" />
      <div className="mb-3 h-3 w-28 rounded bg-white/10" />
      <div className="mb-3 h-10 w-20 rounded bg-white/10" />
      <div className="h-3 w-36 rounded bg-white/10" />
    </div>
  )
}

export default function StatisticsSection() {
  const [stats, setStats] = useState<Statistics | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reducedMotion = useReducedMotion() ?? false

  useEffect(() => {
    const controller = new AbortController()

    async function fetchStatistics() {
      try {
        setIsLoading(true)
        setError(null)

        const response = await getStatistics(controller.signal)

        setStats({
          totalTrains: response.totalTrains,
          totalRoutes: response.totalRoutes,
          totalPassengers: response.totalPassengers,
        })
      } catch (err) {
        if (controller.signal.aborted) return

        console.error("Failed to fetch statistics:", err)
        setError("Unable to load railway statistics.")
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    fetchStatistics()

    return () => controller.abort()
  }, [])

  return (
    <section
      aria-labelledby="statistics-heading"
      className="relative isolate overflow-hidden bg-[#0B1929] py-20 sm:py-24 lg:py-28"
    >
      {/* Background Decorations */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-48 size-[550px] rounded-full bg-[#35C77A]/10 blur-[120px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -left-40 size-[500px] rounded-full bg-blue-500/10 blur-[120px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage: "radial-gradient(#FFFFFF 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7 }}
          className="mx-auto mb-14 max-w-2xl text-center sm:mb-16"
        >
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#35C77A]/20 bg-[#35C77A]/10 px-4 py-2">
            <TrendingUp size={15} className="text-[#35C77A]" />

            <span className="text-xs font-bold tracking-[0.15em] text-[#62E69B]">
              OUR RAILWAY AT A GLANCE
            </span>
          </div>

          <h2
            id="statistics-heading"
            className="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl lg:text-5xl"
          >
            Connecting Journeys.
            <span className="mt-2 block text-[#35C77A]">
              Building Connections.
            </span>
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-slate-400 sm:text-base">
            Discover the growing network connecting trains, routes and
            passengers across our railway platform.
          </p>
        </motion.div>

        {/* Statistics Cards */}
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {isLoading ? (
            statisticItems.map((item) => <LoadingCard key={item.key} />)
          ) : error || !stats ? (
            <div className="col-span-full rounded-2xl border border-white/10 bg-[#142B45]/70 px-6 py-10 text-center">
              <p className="text-sm text-slate-300">
                {error || "Statistics are currently unavailable."}
              </p>

              <button
                onClick={() => window.location.reload()}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#35C77A]/10 px-4 py-2 text-sm font-semibold text-[#62E69B] transition hover:bg-[#35C77A]/20"
              >
                <RefreshCw size={15} />
                Refresh Page
              </button>
            </div>
          ) : (
            statisticItems.map((item, index) => {
              const Icon = item.icon
              const target = stats[item.key]

              return (
                <motion.div
                  key={item.key}
                  initial={
                    reducedMotion ? false : { opacity: 0, y: 30 }
                  }
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{
                    duration: 0.6,
                    delay: reducedMotion ? 0 : index * 0.12,
                  }}
                  whileHover={
                    reducedMotion
                      ? undefined
                      : { y: -7, transition: { duration: 0.25 } }
                  }
                  className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#142B45] to-[#10243A] p-7 shadow-lg shadow-black/10 transition-colors duration-300 hover:border-[#35C77A]/40 sm:p-8"
                >
                  {/* Hover Decoration */}
                  <div className="pointer-events-none absolute -right-12 -top-12 size-32 rounded-full bg-[#35C77A]/5 blur-2xl transition-all duration-500 group-hover:bg-[#35C77A]/15" />

                  <div className="relative">
                    {/* Icon */}
                    <div
                      className={`mb-7 flex size-12 items-center justify-center rounded-xl ${item.iconBg} ${item.iconColor} ring-1 ring-white/5 transition-transform duration-300 group-hover:scale-110`}
                    >
                      <Icon size={25} strokeWidth={1.8} />
                    </div>

                    {/* Label */}
                    <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                      {item.label}
                    </p>

                    {/* Number */}
                    <div className="mb-3">
                      <NumberCounter target={target} />
                    </div>

                    {/* Description */}
                    <p className="text-sm text-slate-400">
                      {item.description}
                    </p>

                    {/* Bottom Accent */}
                    <div className="mt-7 h-1 w-12 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-full origin-left scale-x-0 rounded-full bg-[#35C77A] transition-transform duration-700 group-hover:scale-x-100" />
                    </div>
                  </div>
                </motion.div>
              )
            })
          )}
        </div>

        {/* Bottom Note */}
        {!isLoading && !error && (
          <motion.p
            initial={reducedMotion ? false : { opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-10 text-center text-xs text-slate-500"
          >
            Real-time statistics powered by our railway database.
          </motion.p>
        )}
      </div>
    </section>
  )
}
