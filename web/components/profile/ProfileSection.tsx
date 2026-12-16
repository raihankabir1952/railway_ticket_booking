"use client"

import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import {
  CalendarDays,
  Check,
  CircleAlert,
  House,
  LoaderCircle,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { updateOwnProfile } from "@/lib/api/users"
import { authClient } from "@/lib/auth-client"
import type { Profile, UserRole } from "@/types/user"

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-[#142B45] outline-none transition placeholder:text-slate-400 focus:border-[#35C77A] focus:bg-white focus:ring-4 focus:ring-[#35C77A]/10"

type ProfileFormValues = {
  name: string
  phoneNumber: string
  city: string
  address: string
}

type ProfileFieldErrors = Partial<Record<keyof ProfileFormValues, string>>

type SaveStatus = { type: "success"; message: string } | { type: "error"; message: string }

const emptyForm: ProfileFormValues = {
  name: "",
  phoneNumber: "",
  city: "",
  address: "",
}

function isUserRole(value: unknown): value is UserRole {
  return value === "PASSENGER" || value === "OPERATOR" || value === "ADMIN"
}

function toIsoDate(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString()
  }

  return typeof value === "string" && value ? value : null
}

function toText(value: unknown): string {
  return typeof value === "string" ? value : ""
}

/**
 * Builds the displayed profile from the authenticated session. No dummy or
 * hardcoded data is ever used.
 */
function buildProfile(user: {
  name?: unknown
  email?: unknown
  phoneNumber?: unknown
  city?: unknown
  address?: unknown
  role?: unknown
  createdAt?: unknown
}): Profile {
  return {
    name: toText(user.name),
    email: toText(user.email),
    phoneNumber: toText(user.phoneNumber),
    city: toText(user.city),
    address: toText(user.address),
    role: isUserRole(user.role) ? user.role : "PASSENGER",
    createdAt: toIsoDate(user.createdAt),
  }
}

function formatRole(role: UserRole) {
  return role.charAt(0) + role.slice(1).toLowerCase()
}

function formatDate(value: string | null) {
  if (!value) return "Not available"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return "Not available"

  return date.toLocaleDateString("en-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function initialsOf(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "U"
  )
}

/** Mirrors the server-side validation in `api/src/modules/users`. */
function validateForm(values: ProfileFormValues): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {}
  const name = values.name.trim()
  const phoneNumber = values.phoneNumber.trim()
  const city = values.city.trim()
  const address = values.address.trim()

  if (!name) {
    errors.name = "Full name is required."
  } else if (name.length < 2) {
    errors.name = "Full name must be at least 2 characters."
  } else if (name.length > 100) {
    errors.name = "Full name must be 100 characters or fewer."
  }

  if (!phoneNumber) {
    errors.phoneNumber = "Phone number is required."
  } else if (phoneNumber.length < 7 || phoneNumber.length > 20) {
    errors.phoneNumber = "Phone number must be between 7 and 20 characters."
  } else if (!/^\+?[\d\s\-()]+$/.test(phoneNumber)) {
    errors.phoneNumber =
      "Phone number may only contain digits, spaces, and + - ( ) characters."
  } else {
    const digits = phoneNumber.replace(/\D/g, "")

    if (digits.length < 7 || digits.length > 15) {
      errors.phoneNumber =
        "Phone number must contain between 7 and 15 digits."
    }
  }

  if (city.length > 80) {
    errors.city = "City must be 80 characters or fewer."
  }

  if (address.length > 250) {
    errors.address = "Address must be 250 characters or fewer."
  }

  return errors
}

interface ProfileInputProps {
  id: keyof ProfileFormValues
  label: string
  value: string
  error?: string
  hint?: string
  required?: boolean
  type?: string
  autoComplete?: string
  placeholder?: string
  multiline?: boolean
  onChange: (value: string) => void
}

function ProfileInput({
  id,
  label,
  value,
  error,
  hint,
  required,
  type = "text",
  autoComplete,
  placeholder,
  multiline,
  onChange,
}: ProfileInputProps) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined

  return (
    <div className={multiline ? "sm:col-span-2" : undefined}>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-[#142B45]"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-[#35C77A]">
            *
          </span>
        )}
      </label>

      {multiline ? (
        <textarea
          id={id}
          rows={3}
          value={value}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          className={`${inputClass} resize-y ${error ? "border-red-300" : ""}`}
        />
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          className={`${inputClass} ${error ? "border-red-300" : ""}`}
        />
      )}

      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-[#64748B]">
          {hint}
        </p>
      )}

      {error && (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * Shared profile section used by the passenger, operator, and admin
 * dashboards. Displays the signed-in user's details and lets them edit the
 * allowed fields in place.
 */
export default function ProfileSection() {
  const { data: session, isPending, refetch } = authClient.useSession()
  const [savedProfile, setSavedProfile] = useState<Profile | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [form, setForm] = useState<ProfileFormValues>(emptyForm)
  const [errors, setErrors] = useState<ProfileFieldErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [status, setStatus] = useState<SaveStatus | null>(null)

  const sessionProfile = session?.user ? buildProfile(session.user) : null
  const profile = savedProfile ?? sessionProfile

  function startEditing() {
    if (!profile) return

    setForm({
      name: profile.name,
      phoneNumber: profile.phoneNumber,
      city: profile.city,
      address: profile.address,
    })
    setErrors({})
    setStatus(null)
    setIsEditing(true)
  }

  function cancelEditing() {
    if (isSaving) return

    setForm(emptyForm)
    setErrors({})
    setStatus(null)
    setIsEditing(false)
  }

  function updateField(field: keyof ProfileFormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      const next: ProfileFieldErrors = { ...current }
      next[field] = undefined
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSaving) return

    const validation = validateForm(form)
    setErrors(validation)

    if (Object.keys(validation).length > 0) {
      setStatus(null)
      return
    }

    setIsSaving(true)
    setStatus(null)

    try {
      const updated = await updateOwnProfile({
        name: form.name.trim(),
        phoneNumber: form.phoneNumber.trim(),
        city: form.city.trim(),
        address: form.address.trim(),
      })

      setSavedProfile(updated)
      setIsEditing(false)
      setStatus({ type: "success", message: "Profile updated successfully." })
      toast.success("Profile updated successfully.")

      // Refresh the session store so headers and navigation show the new
      // name without a manual page reload.
      refetch().catch(() => undefined)
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not update your profile."

      setStatus({ type: "error", message })
      toast.error(message)
    } finally {
      setIsSaving(false)
    }
  }

  if (isPending) {
    return (
      <main className="min-h-[calc(100vh-76px)] bg-[#F4F7FA]">
        <div className="mx-auto w-full max-w-5xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
          <div
            role="status"
            className="flex min-h-64 items-center justify-center gap-3 rounded-xl border border-[#142B45]/10 bg-white text-sm text-[#142B45]/65 shadow-[0_1px_3px_rgba(20,43,69,0.06)]"
          >
            <LoaderCircle
              aria-hidden="true"
              className="size-5 animate-spin motion-reduce:animate-none"
            />
            <span>Loading your profile…</span>
          </div>
        </div>
      </main>
    )
  }

  if (!profile) {
    return (
      <main className="min-h-[calc(100vh-76px)] bg-[#F4F7FA]">
        <div className="mx-auto w-full max-w-5xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
          <div className="rounded-xl border border-[#142B45]/10 bg-white px-6 py-16 text-center shadow-[0_1px_3px_rgba(20,43,69,0.06)]">
            <h1 className="text-lg font-semibold text-[#142B45]">
              You are signed out
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">
              Sign in again to view your profile.
            </p>
          </div>
        </div>
      </main>
    )
  }

  const detailRows: Array<{ label: string; value: string; icon: LucideIcon }> =
    [
      { label: "Full Name", value: profile.name, icon: UserRound },
      { label: "Email Address", value: profile.email, icon: Mail },
      { label: "Phone Number", value: profile.phoneNumber, icon: Phone },
      { label: "City", value: profile.city, icon: MapPin },
      { label: "Address", value: profile.address, icon: House },
      {
        label: "Account Role",
        value: formatRole(profile.role),
        icon: ShieldCheck,
      },
      {
        label: "Account Creation Date",
        value: formatDate(profile.createdAt),
        icon: CalendarDays,
      },
    ]

  return (
    <main className="min-h-[calc(100vh-76px)] bg-[#F4F7FA]">
      <div className="mx-auto w-full max-w-5xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
        <header className="mb-8 flex items-center gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#142B45]">
            <UserRound aria-hidden="true" size={23} strokeWidth={1.8} />
          </div>
          <div>
            <p className="text-sm font-medium text-[#64748B]">Account</p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#142B45] sm:text-3xl">
              My Profile
            </h1>
          </div>
        </header>

        <section
          aria-labelledby="profile-heading"
          className="overflow-hidden rounded-xl border border-[#142B45]/10 bg-white shadow-[0_1px_3px_rgba(20,43,69,0.06)]"
        >
          <div className="flex flex-col gap-4 border-b border-[#142B45]/10 px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex min-w-0 items-center gap-4">
              <span
                aria-hidden="true"
                className="grid size-14 shrink-0 place-items-center rounded-full bg-[#142B45] text-lg font-semibold text-white ring-4 ring-[#35C77A]/25"
              >
                {initialsOf(profile.name)}
              </span>

              <div className="min-w-0">
                <h2
                  id="profile-heading"
                  className="truncate text-lg font-semibold text-[#142B45]"
                >
                  {profile.name}
                </h2>
                <p className="truncate text-sm text-[#64748B]">
                  {profile.email}
                </p>
                <span className="mt-2 inline-block rounded-full bg-[#35C77A]/15 px-2.5 py-1 text-xs font-semibold text-[#142B45]">
                  {formatRole(profile.role)}
                </span>
              </div>
            </div>

            {!isEditing && (
              <Button
                type="button"
                variant="outline"
                className="shrink-0 border-[#142B45]/20 text-[#142B45] hover:bg-[#F4F7FA]"
                onClick={startEditing}
              >
                <Pencil aria-hidden="true" />
                Edit Profile
              </Button>
            )}
          </div>

          {status?.type === "error" && (
            <div
              role="alert"
              className="mx-5 mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 sm:mx-6"
            >
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <span>{status.message}</span>
            </div>
          )}

          {status?.type === "success" && (
            <div
              role="status"
              className="mx-5 mt-5 flex items-start gap-2 rounded-lg border border-[#35C77A]/30 bg-[#35C77A]/10 px-4 py-3 text-sm font-medium text-[#142B45] sm:mx-6"
            >
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{status.message}</span>
            </div>
          )}

          {isEditing ? (
            <form onSubmit={handleSubmit} noValidate className="px-5 py-6 sm:px-6">
              <div className="mb-6 rounded-lg border border-[#142B45]/10 bg-[#F4F7FA] px-4 py-3 text-xs leading-5 text-[#64748B]">
                Email address, account role, and account creation date cannot
                be changed from here.
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <ProfileInput
                  id="name"
                  label="Full Name"
                  required
                  value={form.name}
                  error={errors.name}
                  autoComplete="name"
                  placeholder="Enter your full name"
                  onChange={(value) => updateField("name", value)}
                />
                <ProfileInput
                  id="phoneNumber"
                  label="Phone Number"
                  required
                  type="tel"
                  value={form.phoneNumber}
                  error={errors.phoneNumber}
                  autoComplete="tel"
                  placeholder="+880 1XXXXXXXXX"
                  onChange={(value) => updateField("phoneNumber", value)}
                />
                <ProfileInput
                  id="city"
                  label="City"
                  value={form.city}
                  error={errors.city}
                  hint="Optional"
                  autoComplete="address-level2"
                  placeholder="Enter your city"
                  onChange={(value) => updateField("city", value)}
                />
                <ProfileInput
                  id="address"
                  label="Address"
                  multiline
                  value={form.address}
                  error={errors.address}
                  hint="Optional"
                  autoComplete="street-address"
                  placeholder="Enter your address"
                  onChange={(value) => updateField("address", value)}
                />
              </div>

              <div className="mt-6 rounded-lg border border-[#142B45]/10 bg-[#F4F7FA] px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  Account information (read-only)
                </p>

                <dl className="mt-3 grid gap-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-[#64748B]">Email Address</dt>
                    <dd className="mt-1 break-words text-sm font-medium text-[#142B45]">
                      {profile.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Account Role</dt>
                    <dd className="mt-1 text-sm font-medium text-[#142B45]">
                      {formatRole(profile.role)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">
                      Account Creation Date
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-[#142B45]">
                      {formatDate(profile.createdAt)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSaving}
                  className="border-[#142B45]/20 text-[#142B45] hover:bg-[#F4F7FA]"
                  onClick={cancelEditing}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-[#142B45] text-white hover:bg-[#1d3b5b]"
                >
                  {isSaving && (
                    <LoaderCircle
                      aria-hidden="true"
                      className="animate-spin motion-reduce:animate-none"
                    />
                  )}
                  {isSaving ? "Saving…" : "Save Changes"}
                </Button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-x-8 gap-y-6 px-5 py-6 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
              {detailRows.map(({ label, value, icon: Icon }) => (
                <div key={label}>
                  <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    <Icon
                      aria-hidden="true"
                      className="size-3.5 text-[#35C77A]"
                    />
                    {label}
                  </dt>
                  <dd className="mt-1.5 break-words text-sm font-medium text-[#142B45]">
                    {value || "Not provided"}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </div>
    </main>
  )
}
