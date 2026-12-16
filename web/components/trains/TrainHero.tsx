import Image from "next/image"
import Link from "next/link"
import { Search, TrainFront } from "lucide-react"

const heroFacts = [
  "Active trains only",
  "Full-route fares in BDT",
  "Weekly off-day schedule",
  "Advisory seat counts",
]

export default function TrainHero() {
  return (
    <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      <section
        aria-labelledby="trains-heading"
        className="relative isolate overflow-hidden rounded-3xl border border-[#142B45]/10 bg-[#0F2337] shadow-[0_30px_60px_-32px_rgba(20,43,69,0.65)]"
      >
        <Image
          src="/images/train-hero.jpg"
          alt="A train travelling through a scenic railway route"
          fill
          priority
          sizes="(min-width: 1152px) 1152px, 100vw"
          className="object-cover object-center"
        />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1929]/95 via-[#0B1929]/80 to-[#0B1929]/35"
        />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0B1929]/85 via-transparent to-[#0B1929]/20"
        />

        <div className="relative z-10 px-6 py-12 sm:px-10 sm:py-16 lg:px-14 lg:py-20">
          <div className="flex flex-col gap-9 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#35C77A]/30 bg-[#35C77A]/10 px-4 py-1.5 text-[11px] font-bold tracking-[0.16em] text-[#72E8A6] uppercase">
                <span className="size-1.5 rounded-full bg-[#35C77A] shadow-[0_0_10px_#35C77A]" />
                RailWay Train Catalog
              </span>

              <h1
                id="trains-heading"
                className="mt-4 text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem]"
              >
                Explore Your Journey
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-[#DCE7F1] sm:text-base sm:leading-7">
                Find and book your train tickets with ease.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
                <Link
                  href="/#search-form"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#35C77A] px-5 text-sm font-bold text-[#0B1929] shadow-[0_10px_24px_-12px_rgba(53,199,122,0.9)] transition-colors hover:bg-[#4AD88C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
                >
                  <Search aria-hidden="true" size={16} />
                  Search by route
                </Link>

                <span className="text-xs font-medium text-[#C3D2E1]">
                  No account needed to browse
                </span>
              </div>
            </div>

            {/* Small context panel, desktop only */}
            <div className="hidden w-full max-w-xs shrink-0 rounded-2xl border border-white/15 bg-[#0B1929]/35 p-5 backdrop-blur-sm lg:block">
              <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.14em] text-[#C3D2E1] uppercase">
                <TrainFront
                  aria-hidden="true"
                  size={14}
                  className="text-[#35C77A]"
                />
                What you will find
              </p>

              <ul className="mt-4 space-y-2.5">
                {heroFacts.map((fact) => (
                  <li
                    key={fact}
                    className="flex items-center gap-2.5 text-sm text-[#EEF4FA]"
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-[#35C77A]"
                    />
                    {fact}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
