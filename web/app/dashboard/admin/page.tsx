import AdminDashboardStats from "@/components/admin/AdminDashboardStats"

export default function AdminDashboardPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-[#142B45] sm:text-3xl">
          Welcome back, Admin
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#64748B]">
          Here is a snapshot of your railway booking platform.
        </p>
      </header>

      <AdminDashboardStats />
    </main>
  )
}
