import SearchForm from "@/components/home/SearchForm"

export default function HeroSection() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate flex min-h-[720px] items-center overflow-hidden bg-[#142B45] bg-cover bg-center sm:min-h-[740px]"
      style={{
        backgroundImage:
          "linear-gradient(90deg, rgba(10, 25, 40, 0.86) 0%, rgba(10, 25, 40, 0.68) 48%, rgba(10, 25, 40, 0.3) 100%), linear-gradient(0deg, rgba(7, 18, 30, 0.72) 0%, rgba(7, 18, 30, 0) 62%), url('/images/hero-train.jpg')",
        backgroundPosition: "center 56%",
      }}
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="max-w-3xl">
          <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-[0.7rem] font-semibold tracking-[0.14em] text-white shadow-sm backdrop-blur-md">
            <span className="size-2 rounded-full bg-[#35C77A] shadow-[0_0_0_4px_rgba(53,199,122,0.2)]" />
            SMART RAILWAY BOOKING
          </div>

          <h1
            id="hero-heading"
            className="max-w-3xl text-[2.65rem] leading-[1.04] font-semibold tracking-[-0.055em] text-white sm:text-6xl lg:text-7xl"
          >
            Your Journey,
            <br className="hidden sm:block" /> Your Destination
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
            Book your train tickets easily and enjoy a comfortable journey.
          </p>
        </div>

        <div className="mt-10 max-w-6xl sm:mt-12">
          <SearchForm />
        </div>
      </div>
    </section>
  )
}
