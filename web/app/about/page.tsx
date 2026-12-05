
import Link from "next/link"
import {
  ArrowRight,
  ShieldCheck,
  Clock3,
  Ticket,
  TrainFront,
  Target,
  Heart,
  Users,
} from "lucide-react"

const features = [
  {
    icon: Ticket,
    title: "Easy Booking",
    description:
      "Find your preferred train and book tickets through a simple and convenient process.",
  },
  {
    icon: ShieldCheck,
    title: "Reliable Experience",
    description:
      "We aim to make your railway booking experience smooth, transparent, and secure.",
  },
  {
    icon: Clock3,
    title: "Save Your Time",
    description:
      "Explore train information and manage your journey without unnecessary hassle.",
  },
]

const values = [
  {
    icon: Heart,
    title: "Passenger First",
    description:
      "We focus on making every passenger's journey easier and more convenient.",
  },
  {
    icon: ShieldCheck,
    title: "Trust & Transparency",
    description:
      "Clear journey information and a reliable booking experience matter to us.",
  },
  {
    icon: Users,
    title: "Service & Support",
    description:
      "We believe every passenger deserves a helpful and comfortable experience.",
  },
]

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-[#F4F7FA]">

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#142B45] px-4 py-24 sm:px-6 lg:py-32">
        <div className="absolute -right-20 -top-24 size-80 rounded-full bg-[#35C77A]/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 size-80 rounded-full bg-[#35C77A]/10 blur-3xl" />

        <div className="relative mx-auto max-w-6xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-[#8DE6B2]">
            <TrainFront className="size-4" />
            About RailWay
          </span>

          <h1 className="mx-auto mt-7 max-w-3xl text-4xl font-extrabold leading-tight text-white sm:text-5xl lg:text-6xl">
            Making Every Journey
            <span className="block text-[#35C77A]">
              Simpler & Better
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-[#C4D0DC] sm:text-lg">
            RailWay is a railway ticket booking platform designed to
            help passengers explore train journeys and manage their
            travel experience with ease.
          </p>

          <Link
            href="/trains"
            className="mt-9 inline-flex items-center gap-2 rounded-xl bg-[#35C77A] px-7 py-3.5 font-semibold text-white transition hover:bg-[#28AE67]"
          >
            Explore Trains
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      {/* Introduction */}
      <section className="px-4 py-20 sm:px-6">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">

          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-[#208B53]">
              Who We Are
            </p>

            <h2 className="mt-4 text-3xl font-bold leading-tight text-[#142B45] sm:text-4xl">
              Your Journey,
              <span className="text-[#208B53]"> Our Priority.</span>
            </h2>

            <p className="mt-6 leading-8 text-[#667789]">
              Planning a train journey should not be complicated.
              RailWay aims to bring train information and ticket
              booking into one convenient platform.
            </p>

            <p className="mt-4 leading-8 text-[#667789]">
              Whether you are travelling for work, education, or
              exploring new places, our goal is to help you plan
              your journey with confidence.
            </p>

            <div className="mt-8 flex items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-xl bg-[#E5F7ED]">
                <Target className="size-6 text-[#208B53]" />
              </div>

              <div>
                <h3 className="font-bold text-[#142B45]">
                  Our Mission
                </h3>
                <p className="mt-1 text-sm text-[#667789]">
                  Making railway travel booking easier for everyone.
                </p>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-3 rounded-3xl bg-[#35C77A]/10 blur-xl" />

            <div className="relative overflow-hidden rounded-3xl bg-[#142B45] p-8 sm:p-10">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-[#35C77A]/15">
                <TrainFront className="size-9 text-[#35C77A]" />
              </div>

              <h3 className="mt-8 text-2xl font-bold text-white">
                Rent? No. Just Ride.
              </h3>

              <p className="mt-4 leading-8 text-[#C4D0DC]">
                Discover routes, explore trains, and prepare for
                your next destination with RailWay.
              </p>

              <div className="mt-8 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-2/3 rounded-full bg-[#35C77A]" />
              </div>

              <p className="mt-3 text-xs font-medium tracking-wider text-[#8DE6B2]">
                YOUR JOURNEY STARTS HERE
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* Features */}
      <section className="bg-white px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-6xl">

          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-[#208B53]">
              Why RailWay
            </p>

            <h2 className="mt-3 text-3xl font-bold text-[#142B45] sm:text-4xl">
              Travel Made More Convenient
            </h2>

            <p className="mt-4 leading-7 text-[#667789]">
              Everything we aim to provide for a better railway
              booking experience.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon

              return (
                <div
                  key={feature.title}
                  className="group rounded-2xl border border-[#E5EBF0] bg-white p-7 transition duration-300 hover:-translate-y-1 hover:border-[#35C77A] hover:shadow-xl hover:shadow-[#142B45]/5"
                >
                  <div className="flex size-14 items-center justify-center rounded-2xl bg-[#EAF8F0] transition group-hover:bg-[#35C77A]">
                    <Icon className="size-7 text-[#208B53] transition group-hover:text-white" />
                  </div>

                  <h3 className="mt-6 text-xl font-bold text-[#142B45]">
                    {feature.title}
                  </h3>

                  <p className="mt-3 leading-7 text-[#667789]">
                    {feature.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-[#208B53]">
              What We Believe
            </p>

            <h2 className="mt-3 text-3xl font-bold text-[#142B45] sm:text-4xl">
              Our Core Values
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {values.map((value) => {
              const Icon = value.icon

              return (
                <div
                  key={value.title}
                  className="rounded-2xl bg-white p-7 shadow-sm"
                >
                  <Icon className="size-8 text-[#35C77A]" />

                  <h3 className="mt-5 text-lg font-bold text-[#142B45]">
                    {value.title}
                  </h3>

                  <p className="mt-3 leading-7 text-[#667789]">
                    {value.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-[#142B45] px-6 py-14 text-center sm:px-12">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready for Your Next Journey?
          </h2>

          <p className="mx-auto mt-4 max-w-xl leading-7 text-[#C4D0DC]">
            Explore available trains and start planning your next trip.
          </p>

          <Link
            href="/trains"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[#35C77A] px-7 py-3.5 font-semibold text-white transition hover:bg-[#28AE67]"
          >
            Find Your Train
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  )
}
