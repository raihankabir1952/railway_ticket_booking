import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "cn"

type PaginationTone = "light" | "dark"

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  tone?: PaginationTone
  className?: string
  label?: string
}

type PageItem = number | "gap"

// First page, last page, and the pages around the current one, with gaps for
// anything hidden in between.
function buildPageItems(page: number, totalPages: number): PageItem[] {
  const items: PageItem[] = []
  const last = totalPages

  let start = Math.max(2, page - 1)
  let end = Math.min(last - 1, page + 1)

  if (page <= 2) end = Math.min(last - 1, 3)
  if (page >= last - 1) start = Math.max(2, last - 2)

  items.push(1)
  if (start > 2) items.push("gap")
  for (let current = start; current <= end; current += 1) items.push(current)
  if (end < last - 1) items.push("gap")
  if (last > 1) items.push(last)

  return items
}

const toneStyles = {
  light: {
    nav: "text-[#142B45]",
    control:
      "border-[#142B45]/15 text-[#142B45] hover:bg-[#142B45]/5 focus-visible:outline-[#142B45]",
    active: "border-[#142B45] bg-[#142B45] text-white",
    disabled: "text-[#142B45]/35",
  },
  dark: {
    nav: "text-[#B9C7DD]",
    control:
      "border-[#2A3A58] text-[#DCE6F0] hover:bg-[#203250] focus-visible:outline-[#35C77A]",
    active: "border-[#35C77A] bg-[#35C77A] text-[#0B1730]",
    disabled: "text-[#B9C7DD]/40",
  },
} satisfies Record<PaginationTone, Record<string, string>>

function controlClassName(tone: PaginationTone, active = false): string {
  const styles = toneStyles[tone]
  return cn(
    "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent",
    active ? styles.active : styles.control,
  )
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  tone = "light",
  className,
  label = "Pagination",
}: PaginationProps) {
  if (totalPages <= 1) return null

  const styles = toneStyles[tone]

  return (
    <nav
      aria-label={label}
      className={cn(
        "flex flex-wrap items-center justify-center gap-1.5",
        styles.nav,
        className,
      )}
    >
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        aria-label="Previous page"
        className={cn(
          controlClassName(tone),
          page <= 1 && "pointer-events-none opacity-40",
        )}
      >
        <ChevronLeft aria-hidden="true" size={16} />
      </button>

      {buildPageItems(page, totalPages).map((item, index) =>
        item === "gap" ? (
          <span
            key={`gap-${index}`}
            aria-hidden="true"
            className="inline-flex size-9 items-center justify-center text-sm"
          >
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            aria-label={`Page ${item}`}
            aria-current={item === page ? "page" : undefined}
            className={cn(controlClassName(tone, item === page))}
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        aria-label="Next page"
        className={cn(
          controlClassName(tone),
          page >= totalPages && "pointer-events-none opacity-40",
        )}
      >
        <ChevronRight aria-hidden="true" size={16} />
      </button>
    </nav>
  )
}

export default Pagination
