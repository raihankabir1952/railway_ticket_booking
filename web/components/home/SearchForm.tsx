import { CalendarDays, MapPin, Search } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"

interface SearchFieldProps {
  id: string
  label: string
  placeholder?: string
  icon: LucideIcon
  type?: "text" | "date"
}

function SearchField({
  id,
  label,
  placeholder,
  icon: Icon,
  type = "text",
}: SearchFieldProps) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 transition-colors focus-within:border-[#35C77A] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#35C77A]/10">
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-[#142B45]/65"
      >
        {label}
      </label>
      <div className="mt-1.5 flex items-center gap-2.5">
        <Icon
          aria-hidden="true"
          size={17}
          strokeWidth={1.8}
          className="shrink-0 text-[#142B45]/55"
        />
        <input
          id={id}
          name={id}
          type={type}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full min-w-0 bg-transparent text-sm font-semibold text-[#142B45] outline-none placeholder:font-normal placeholder:text-slate-400"
        />
      </div>
    </div>
  )
}

export default function SearchForm() {
  const shouldReduceMotion = useReducedMotion() ?? false

  return (
    <form
      role="search"
      aria-label="Search train journeys"
      className="rounded-[28px] border border-white/80 bg-white p-3 shadow-[0_24px_70px_rgba(7,22,38,0.28)] sm:p-4"
    >
      <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto]">
        <SearchField
          id="from"
          label="From"
          placeholder="Departure station"
          icon={MapPin}
        />
        <SearchField
          id="to"
          label="To"
          placeholder="Destination station"
          icon={MapPin}
        />
        <SearchField
          id="journey-date"
          label="Journey Date"
          icon={CalendarDays}
          type="date"
        />
        <motion.button
          type="button"
          whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-2xl bg-[#142B45] px-6 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(20,43,69,0.18)] transition-colors hover:bg-[#1b3859] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A] md:col-span-2 xl:col-span-1"
        >
          <Search
            aria-hidden="true"
            size={18}
            strokeWidth={2}
            className="text-[#35C77A]"
          />
          Search Trains
        </motion.button>
      </div>
    </form>
  )
}
