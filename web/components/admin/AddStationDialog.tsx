
"use client"

import { useState, type FormEvent } from "react"
import {
  MapPin,
  TrainFront,
  Building2,
  Hash,
  X,
  Plus,
  Loader2,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { createStation } from "@/lib/api/stations"

interface AddStationDialogProps {
  onStationAdded: () => void
}

export default function AddStationDialog({
  onStationAdded,
}: AddStationDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const [formData, setFormData] = useState({
    name: "",
    code: "",
    division: "",
  })

  const handleClose = () => {
    if (loading) return

    setOpen(false)
    setFormData({
      name: "",
      code: "",
      division: "",
    })
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    try {
      setLoading(true)

      await createStation({
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        division: formData.division.trim(),
      })

      toast.success("Station added successfully!")

      setFormData({
        name: "",
        code: "",
        division: "",
      })

      setOpen(false)
      onStationAdded()
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to add station.",
      )
    } finally {
      setLoading(false)
    }
  }

  const inputClassName =
    "w-full rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm font-medium text-gray-900 placeholder:font-normal placeholder:text-gray-400 outline-none transition-all focus:border-[#35C77A] focus:ring-4 focus:ring-[#35C77A]/10"

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className="h-11 rounded-xl bg-[#142B45] px-5 font-semibold text-white shadow-sm transition-all hover:bg-[#1b3859] hover:shadow-md"
      >
        <Plus size={18} />
        Add Station
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0B1728]/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleClose()
            }
          }}
        >
          <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="relative overflow-hidden bg-[#142B45] px-6 py-7 sm:px-8">
              <div className="absolute -right-8 -top-12 size-40 rounded-full bg-[#35C77A]/10" />
              <div className="absolute -bottom-16 right-20 size-40 rounded-full bg-white/5" />

              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                aria-label="Close modal"
                className="absolute right-5 top-5 z-10 rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <X size={20} />
              </button>

              <div className="relative flex items-center gap-4">
                <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#35C77A] text-[#142B45] shadow-lg">
                  <TrainFront size={27} strokeWidth={2} />
                </div>

                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-[2px] text-[#35C77A]">
                    RailWay Administration
                  </p>
                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    Add New Station
                  </h2>
                  <p className="mt-1 text-sm text-white/65">
                    Add a new railway station to your network.
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit} className="space-y-5 px-6 py-7 sm:px-8">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="station-name"
                    className="text-sm font-semibold text-gray-800"
                  >
                    Station Name
                  </label>
                  <span className="text-xs text-gray-400">Required</span>
                </div>

                <div className="relative">
                  <MapPin
                    size={19}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="station-name"
                    type="text"
                    placeholder="Enter station name"
                    required
                    autoComplete="off"
                    value={formData.name}
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        name: event.target.value,
                      })
                    }
                    className={inputClassName}
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="station-code"
                    className="text-sm font-semibold text-gray-800"
                  >
                    Station Code
                  </label>
                  <span className="text-xs text-gray-400">Required</span>
                </div>

                <div className="relative">
                  <Hash
                    size={19}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="station-code"
                    type="text"
                    placeholder="e.g. DHK"
                    required
                    maxLength={10}
                    autoComplete="off"
                    value={formData.code}
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        code: event.target.value.toUpperCase(),
                      })
                    }
                    className={inputClassName}
                  />
                </div>
                <p className="mt-1.5 text-xs text-gray-400">
                  Use a unique code for each station.
                </p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="station-division"
                    className="text-sm font-semibold text-gray-800"
                  >
                    Division
                  </label>
                  <span className="text-xs text-gray-400">Required</span>
                </div>

                <div className="relative">
                  <Building2
                    size={19}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="station-division"
                    type="text"
                    placeholder="e.g. Dhaka"
                    required
                    autoComplete="off"
                    value={formData.division}
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        division: event.target.value,
                      })
                    }
                    className={inputClassName}
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClose}
                  disabled={loading}
                  className="h-11 rounded-xl border-gray-200 px-6 text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  disabled={loading}
                  className="h-11 rounded-xl bg-[#142B45] px-6 font-semibold text-white shadow-sm hover:bg-[#1b3859] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Adding Station...
                    </>
                  ) : (
                    <>
                      <Plus size={18} />
                      Create Station
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
