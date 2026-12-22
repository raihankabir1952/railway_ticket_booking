"use client"

import { useState } from "react"
import { Download, LoaderCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  downloadBookingTicket,
  saveTicketDownload,
} from "@/lib/api/booking"

interface DownloadTicketButtonProps {
  bookingId: string
  className?: string
}

export default function DownloadTicketButton({
  bookingId,
  className,
}: DownloadTicketButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false)
  const [error, setError] = useState("")

  async function handleDownload() {
    if (isDownloading) return

    setIsDownloading(true)
    setError("")

    try {
      const download = await downloadBookingTicket(bookingId)
      saveTicketDownload(download)
    } catch (downloadError) {
      setError(
        downloadError instanceof Error
          ? downloadError.message
          : "Failed to download your ticket. Please try again.",
      )
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div
      className={`flex flex-col items-start gap-1.5 sm:items-end ${
        className ?? ""
      }`}
    >
      <Button
        type="button"
        size="lg"
        onClick={handleDownload}
        disabled={isDownloading}
        aria-busy={isDownloading}
        className="min-h-10 rounded-xl bg-[#142B45] px-4 text-sm font-semibold text-white transition hover:bg-[#1d3b5d] disabled:opacity-60"
      >
        {isDownloading ? (
          <>
            <LoaderCircle aria-hidden="true" className="animate-spin" />
            Generating PDF...
          </>
        ) : (
          <>
            <Download aria-hidden="true" />
            Download Ticket
          </>
        )}
      </Button>

      {error && (
        <p role="alert" className="max-w-64 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
