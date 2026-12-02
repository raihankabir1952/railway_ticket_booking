import type { LucideIcon } from "lucide-react"

interface AdminStatCardProps {
  title: string
  value: string
  description: string
  icon: LucideIcon
}

export default function AdminStatCard({
  title,
  value,
  description,
  icon: Icon,
}: AdminStatCardProps) {
  return (
    <article className="rounded-2xl border border-[#142B45]/10 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-slate-600">{title}</h2>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-[#142B45]">
            {value}
          </p>
          <p className="mt-2 text-xs text-slate-500">{description}</p>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eef7f2] text-[#16864d]">
          <Icon aria-hidden="true" size={19} />
        </span>
      </div>
    </article>
  )
}
