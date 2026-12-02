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
    <article className="rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-[0_1px_3px_rgba(20,43,69,0.06)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-[#64748B]">{title}</h2>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-[#142B45]">
            {value}
          </p>
          <p className="mt-2 text-xs leading-5 text-[#64748B]">{description}</p>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#142B45]">
          <Icon aria-hidden="true" size={19} />
        </span>
      </div>
    </article>
  )
}
