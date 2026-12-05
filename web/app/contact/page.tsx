
"use client"

import {
  Clock3,
  Headphones,
  Mail,
  MapPin,
  MessageCircle,
  Send,
  ShieldCheck,
} from "lucide-react"
import { toast } from "sonner"
import type { FormEvent } from "react"

const contactOptions = [
  {
    icon: Headphones,
    title: "Booking Assistance",
    description:
      "Need help with your booking or ticket information? Let us know.",
  },
  {
    icon: MessageCircle,
    title: "General Questions",
    description:
      "Have questions about RailWay or how the platform works?",
  },
  {
    icon: Mail,
    title: "Feedback & Suggestions",
    description:
      "Share your ideas and suggestions to help improve RailWay.",
  },
]

export default function ContactPage() {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    toast.info("Contact form submission will be available soon.")
  }

  return (
    <main className="min-h-screen bg-[#F4F7FA]">

      {/* Hero */}
      <section className="relative overflow-hidden bg-[#142B45] px-4 py-20 sm:px-6 lg:py-24">
        <div className="absolute -right-20 -top-24 size-80 rounded-full bg-[#35C77A]/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 size-80 rounded-full bg-[#35C77A]/10 blur-3xl" />

        <div className="relative mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-[#8DE6B2]">
            <MessageCircle className="size-4" />
            Contact RailWay
          </span>

          <h1 className="mt-7 text-4xl font-extrabold text-white sm:text-5xl lg:text-6xl">
            We Would Love to
            <span className="block text-[#35C77A]">
              Hear From You
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-[#C4D0DC] sm:text-lg">
            Have a question, need assistance, or want to share
            feedback? Send us a message. We are here to help.
          </p>
        </div>
      </section>

      {/* Contact Content */}
      <section className="px-4 py-16 sm:px-6 lg:py-20">
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-5">

          {/* Left Information */}
          <div className="space-y-6 lg:col-span-2">

            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-[#208B53]">
                Get In Touch
              </p>

              <h2 className="mt-3 text-3xl font-bold text-[#142B45]">
                How Can We Help You?
              </h2>

              <p className="mt-4 leading-7 text-[#667789]">
                Whether you need booking assistance or want to
                share feedback, choose a topic and send us
                your message.
              </p>
            </div>

            {contactOptions.map((option) => {
              const Icon = option.icon

              return (
                <div
                  key={option.title}
                  className="flex gap-4 rounded-2xl border border-[#E3EAF0] bg-white p-5 transition hover:border-[#35C77A] hover:shadow-md"
                >
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF8F0]">
                    <Icon className="size-6 text-[#208B53]" />
                  </div>

                  <div>
                    <h3 className="font-bold text-[#142B45]">
                      {option.title}
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-[#667789]">
                      {option.description}
                    </p>
                  </div>
                </div>
              )
            })}

            <div className="rounded-2xl bg-[#142B45] p-6">
              <div className="flex size-12 items-center justify-center rounded-xl bg-[#35C77A]/15">
                <ShieldCheck className="size-6 text-[#35C77A]" />
              </div>

              <h3 className="mt-5 text-lg font-bold text-white">
                Your Feedback Matters
              </h3>

              <p className="mt-2 text-sm leading-7 text-[#C4D0DC]">
                Your feedback helps us understand passenger needs
                and improve the RailWay experience.
              </p>
            </div>
          </div>

          {/* Right: Contact Form */}
          <div className="rounded-2xl border border-[#E3EAF0] bg-white p-6 shadow-sm sm:p-8 lg:col-span-3">

            <div>
              <h2 className="text-2xl font-bold text-[#142B45]">
                Send Us a Message
              </h2>

              <p className="mt-2 text-sm text-[#667789]">
                Fill out the form below with your details.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="name"
                    className="mb-2 block text-sm font-semibold text-[#142B45]"
                  >
                    Full Name
                  </label>

                  <input
                    id="name"
                    name="name"
                    type="text"
                    placeholder="Enter your name"
                    required
                    className="w-full rounded-xl border border-[#DCE5EC] bg-[#FAFBFC] px-4 py-3 text-sm text-[#142B45] outline-none transition placeholder:text-[#A0ACB7] focus:border-[#35C77A] focus:bg-white focus:ring-2 focus:ring-[#35C77A]/10"
                  />
                </div>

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
                    required
                    className="w-full rounded-xl border border-[#DCE5EC] bg-[#FAFBFC] px-4 py-3 text-sm text-[#142B45] outline-none transition placeholder:text-[#A0ACB7] focus:border-[#35C77A] focus:bg-white focus:ring-2 focus:ring-[#35C77A]/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="subject"
                  className="mb-2 block text-sm font-semibold text-[#142B45]"
                >
                  Subject
                </label>

                <select
                  id="subject"
                  name="subject"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-[#DCE5EC] bg-[#FAFBFC] px-4 py-3 text-sm text-[#142B45] outline-none transition focus:border-[#35C77A] focus:bg-white focus:ring-2 focus:ring-[#35C77A]/10"
                >
                  <option value="" disabled>
                    Select a subject
                  </option>
                  <option value="booking">Booking Assistance</option>
                  <option value="train">Train Information</option>
                  <option value="payment">Payment Related</option>
                  <option value="feedback">Feedback & Suggestions</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="message"
                  className="mb-2 block text-sm font-semibold text-[#142B45]"
                >
                  Your Message
                </label>

                <textarea
                  id="message"
                  name="message"
                  rows={6}
                  required
                  minLength={10}
                  placeholder="Write your message here..."
                  className="w-full resize-none rounded-xl border border-[#DCE5EC] bg-[#FAFBFC] px-4 py-3 text-sm text-[#142B45] outline-none transition placeholder:text-[#A0ACB7] focus:border-[#35C77A] focus:bg-white focus:ring-2 focus:ring-[#35C77A]/10"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#35C77A] px-6 py-3.5 font-semibold text-white transition hover:bg-[#28AE67] sm:w-auto"
              >
                Send Message
                <Send className="size-4" />
              </button>

              <p className="text-xs leading-5 text-[#8493A1]">
                Contact form submission is not connected to a backend yet.
              </p>

            </form>
          </div>

        </div>
      </section>

      {/* Bottom Section */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 rounded-2xl border border-[#E3EAF0] bg-white p-6 sm:flex-row sm:p-8">

          <div className="flex items-center gap-4">
            <div className="flex size-12 items-center justify-center rounded-xl bg-[#EAF8F0]">
              <Clock3 className="size-6 text-[#208B53]" />
            </div>

            <div>
              <h3 className="font-bold text-[#142B45]">
                We Value Your Time
              </h3>

              <p className="mt-1 text-sm text-[#667789]">
                We aim to make your travel experience easier.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-sm font-medium text-[#208B53]">
            <MapPin className="size-5" />
            Made for Railway Travelers
          </div>

        </div>
      </section>
    </main>
  )
}
