"use client"

import { motion, useReducedMotion, type Variants } from "framer-motion"
import SearchForm from "@/components/home/SearchForm"

const createRevealVariants = (delay: number, offsetY = 18): Variants => ({
  hidden: { opacity: 0, y: offsetY },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] },
  },
})

const headingLineTransition = {
  duration: 11.2,
  delay: 0.12,
  ease: "easeOut" as const,
  repeat: Infinity,
  repeatType: "loop" as const,
}

const firstHeadingLineVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: [0, 1, 1, 0, 0],
    y: [24, 0, 0, 24, 24],
    transition: {
      ...headingLineTransition,
      times: [0, 0.0625, 0.9554, 0.96875, 1],
    },
  },
}

const secondHeadingLineVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: [0, 0, 1, 1, 0, 0],
    y: [24, 24, 0, 0, 24, 24],
    transition: {
      ...headingLineTransition,
      times: [0, 0.0134, 0.0759, 0.96875, 0.9821, 1],
    },
  },
}

export default function HeroSection() {
  const shouldReduceMotion = useReducedMotion() ?? false

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate flex min-h-[720px] items-center overflow-hidden bg-[#142B45] sm:min-h-[740px]"
    >
      {/* Train Background Image */}
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-cover"
        initial={{ scale: 1 }}
        animate={{ scale: shouldReduceMotion ? 1 : 1.05 }}
        transition={{ duration: 30, ease: "linear" }}
        style={{
          backgroundImage: "url('/images/hero-train1.jpg')",
          backgroundPosition: "center 56%",
        }}
      />

      {/* Light Overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#081D30]/45 via-[#081D30]/20 to-transparent"
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#081D30]/40 via-transparent to-transparent"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {/* Hero Content */}
        <div className="max-w-3xl">
          <motion.div
            variants={createRevealVariants(0, -10)}
            initial={shouldReduceMotion ? false : "hidden"}
            animate="visible"
            className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-white/25 bg-transparent px-4 py-2 text-[0.7rem] font-semibold tracking-[0.14em] text-white"
          >
            <span className="size-2 rounded-full bg-[#35C77A] shadow-[0_0_0_4px_rgba(53,199,122,0.2)]" />
            SMART RAILWAY BOOKING
          </motion.div>

          <h1
            id="hero-heading"
            className="max-w-3xl text-[2.65rem] leading-[1.04] font-semibold tracking-[-0.055em] text-white drop-shadow-lg sm:text-6xl lg:text-7xl"
          >
            <motion.span
              variants={firstHeadingLineVariants}
              initial={shouldReduceMotion ? false : "hidden"}
              animate={shouldReduceMotion ? { opacity: 1, y: 0 } : "visible"}
              className="inline-block"
            >
              Your Journey,
            </motion.span>

            <br className="hidden sm:block" />{" "}

            <motion.span
              variants={secondHeadingLineVariants}
              initial={shouldReduceMotion ? false : "hidden"}
              animate={shouldReduceMotion ? { opacity: 1, y: 0 } : "visible"}
              className="inline-block"
            >
              Your Destination
            </motion.span>
          </h1>

          <motion.p
            variants={createRevealVariants(0.24)}
            initial={shouldReduceMotion ? false : "hidden"}
            animate="visible"
            className="mt-4 max-w-xl text-base leading-relaxed text-white drop-shadow-md sm:text-lg"
          >
            Book your train tickets easily and enjoy a comfortable journey.
          </motion.p>
        </div>

        {/* Transparent Search Form */}
        <motion.div
          variants={createRevealVariants(0.38)}
          initial={shouldReduceMotion ? false : "hidden"}
          animate="visible"
          className="mt-6 max-w-6xl sm:mt-8"
        >
          <SearchForm />
        </motion.div>
      </div>
    </section>
  )
}
