
"use client"

import { useState, type FormEvent } from "react"
import {
  CheckCircle2,
  LoaderCircle,
  MapPinPlus,
  Send,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { createStationRequest } from "@/lib/api/station-requests"
import { toast } from "sonner"

interface StationFormValues {
  name: string
  code: string
  division: string
}

const initialValues: StationFormValues = {
  name: "",
  code: "",
  division: "",
}

export default function StationRequestsPage() {
  const [formData, setFormData] = useState<StationFormValues>(initialValues)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  function handleChange(
    field: keyof StationFormValues,
    value: string,
  ) {
    setFormData((current) => ({
      ...current,
      [field]: value,
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSubmitting) return

    setIsSubmitting(true)
    setSubmitted(false)

    try {
      await createStationRequest({
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        division: formData.division.trim(),
      })

      setFormData(initialValues)
      setSubmitted(true)
      toast.success("Station request submitted successfully.")
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not submit station request.",
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-[calc(100vh-76px)] w-full bg-[#0B1730] px-4 py-8 text-[#EEF3FC] sm:px-6 sm:py-7 lg:px-6 xl:px-8">
      <div className="mx-auto w-full max-w-[1280px]">
        <header className="mb-7">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-xl border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#35C77A]">
              <MapPinPlus aria-hidden="true" size={24} />
            </span>

            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#EEF3FC] sm:text-3xl">
                Station Requests
              </h1>
              <p className="mt-1 text-sm text-[#A9B7CF]">
                Request new stations to add them to your train routes
              </p>
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-2xl border border-[#2A3A58] bg-[#14213B] p-5 shadow-[0_8px_24px_rgba(2,8,23,0.18)] sm:p-7">
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-[#EEF3FC]">
                Request New Station
              </h2>
              <p className="mt-1 text-sm leading-6 text-[#A9B7CF]">
                Provide the station information below. An administrator will
                review your request.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="station-name"
                  className="mb-2 block text-sm font-medium text-[#DCE6F0]"
                >
                  Station Name
                </label>
                <input
                  id="station-name"
                  type="text"
                  required
                  maxLength={100}
                  value={formData.name}
                  onChange={(event) =>
                    handleChange("name", event.target.value)
                  }
                  placeholder="e.g. Gaibandha"
                  disabled={isSubmitting}
                  className="h-11 w-full rounded-lg border border-[#40516D] bg-[#0B1730] px-4 text-sm text-white outline-none transition-colors placeholder:text-[#7183A3] focus:border-[#35C77A] focus:ring-1 focus:ring-[#35C77A] disabled:opacity-60"
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="station-code"
                    className="mb-2 block text-sm font-medium text-[#DCE6F0]"
                  >
                    Station Code
                  </label>
                  <input
                    id="station-code"
                    type="text"
                    required
                    maxLength={10}
                    value={formData.code}
                    onChange={(event) =>
                      handleChange(
                        "code",
                        event.target.value.toUpperCase(),
                      )
                    }
                    placeholder="e.g. GAI"
                    disabled={isSubmitting}
                    className="h-11 w-full rounded-lg border border-[#40516D] bg-[#0B1730] px-4 text-sm uppercase text-white outline-none transition-colors placeholder:text-[#7183A3] focus:border-[#35C77A] focus:ring-1 focus:ring-[#35C77A] disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="station-division"
                    className="mb-2 block text-sm font-medium text-[#DCE6F0]"
                  >
                    Division
                  </label>
                  <input
                    id="station-division"
                    type="text"
                    required
                    maxLength={100}
                    value={formData.division}
                    onChange={(event) =>
                      handleChange("division", event.target.value)
                    }
                    placeholder="e.g. Rangpur"
                    disabled={isSubmitting}
                    className="h-11 w-full rounded-lg border border-[#40516D] bg-[#0B1730] px-4 text-sm text-white outline-none transition-colors placeholder:text-[#7183A3] focus:border-[#35C77A] focus:ring-1 focus:ring-[#35C77A] disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="border-t border-[#344563] pt-5">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-11 w-full gap-2 rounded-lg bg-[#35C77A] px-5 font-semibold text-[#0B1730] hover:bg-[#58D88F] sm:w-auto"
                >
                  {isSubmitting ? (
                    <>
                      <LoaderCircle
                        aria-hidden="true"
                        size={17}
                        className="animate-spin"
                      />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send aria-hidden="true" size={17} />
                      Submit Station Request
                    </>
                  )}
                </Button>
              </div>
            </form>
          </section>

          <aside className="h-fit rounded-2xl border border-[#2A3A58] bg-[#14213B] p-5">
            <h2 className="text-base font-semibold text-[#EEF3FC]">
              Request Information
            </h2>

            <div className="mt-5 space-y-5">
              <div className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-400/10 text-amber-400">
                  <LoaderCircle size={18} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#EEF3FC]">
                    Pending Review
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#A9B7CF]">
                    Your request will wait for administrator approval.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#35C77A]/10 text-[#35C77A]">
                  <CheckCircle2 size={18} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#EEF3FC]">
                    Approved
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#A9B7CF]">
                    Once approved, the station will be added to the station
                    database.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-[#40516D] bg-[#0B1730] p-4">
              <p className="text-xs leading-5 text-[#A9B7CF]">
                Please check the station name and code before submitting.
                Duplicate station requests may be rejected.
              </p>
            </div>
          </aside>
        </div>

        {submitted && (
          <div
            role="status"
            className="mt-6 flex items-center gap-3 rounded-xl border border-[#35C77A]/30 bg-[#12643F]/15 p-4 text-sm text-[#8AE5B1]"
          >
            <CheckCircle2 size={19} />
            Your station request has been submitted and is awaiting review.
          </div>
        )}
      </div>
    </main>
  )
}
