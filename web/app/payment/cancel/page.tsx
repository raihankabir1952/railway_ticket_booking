
"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  CircleHelp,
  CreditCard,
  RotateCcw,
  Ticket,
  TrainFront,
} from "lucide-react";
import { getMyPayments } from "@/lib/api/booking";

interface PaymentInfo {
  id: string;
  transactionId: string;
  trainName: string;
  trainNumber: string;
  fromStation: string;
  toStation: string;
  amountMinor: number;
  status: string;
}

function CancelContent() {
  const searchParams = useSearchParams();
  const paymentId = searchParams.get("paymentId");

  const [payment, setPayment] = useState<PaymentInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const verifyPayment = async () => {
      if (!paymentId) {
        setError("Payment information is missing.");
        setLoading(false);
        return;
      }

      try {
        const { items: payments } = await getMyPayments({ limit: 100 });

        if (!active) return;

        const matchedPayment = payments.find(
          (item) => item.id === paymentId,
        );

        if (!matchedPayment) {
          setError("We could not find this payment in your account.");
          return;
        }

        if (matchedPayment.status !== "CANCELLED") {
          setError("This transaction is not marked as cancelled.");
          return;
        }

        setPayment(matchedPayment);
      } catch {
        if (active) {
          setError("Unable to retrieve payment information.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    verifyPayment();

    return () => {
      active = false;
    };
  }, [paymentId]);

  const formatAmount = (amountMinor: number) =>
    `৳${(amountMinor / 100).toLocaleString("en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fb]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-11 w-11 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
          <p className="text-sm font-medium text-slate-500">
            Checking transaction...
          </p>
        </div>
      </main>
    );
  }

  if (error || !payment) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fb] px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <CircleHelp className="mx-auto mb-4 text-amber-500" size={44} />
          <h1 className="text-2xl font-bold text-slate-800">
            Payment Status
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            {error || "Payment information is unavailable."}
          </p>
          <Link
            href="/dashboard/passenger/payments"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#5145cd] px-6 py-3 text-sm font-semibold text-white hover:bg-[#4035b3]"
          >
            View My Payments
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f7fb] px-4 py-12">
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-indigo-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-slate-200/70 blur-3xl" />

      <div className="relative w-full max-w-xl">
        <Link
          href="/"
          className="mb-10 inline-flex items-center gap-2 text-xl font-extrabold text-[#29235b]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5145cd] text-white">
            <TrainFront size={21} />
          </span>
          RailWay
        </Link>

        <section className="overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-2xl shadow-slate-200/70">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#343c59] via-[#46516f] to-[#65718c] px-7 py-10 text-center text-white sm:px-12">
            <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full border-[28px] border-white/5" />

            <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border border-white/20 bg-white/10 backdrop-blur">
              <Ban size={38} strokeWidth={1.8} />
            </div>

            <p className="relative mb-3 text-xs font-bold uppercase tracking-[0.25em] text-slate-300">
              Transaction Cancelled
            </p>

            <h1 className="relative text-3xl font-extrabold sm:text-4xl">
              Payment Cancelled
            </h1>

            <p className="relative mx-auto mt-4 max-w-sm text-sm leading-6 text-slate-300">
              You chose to cancel this payment. No successful payment was
              recorded for this transaction.
            </p>
          </div>

          <div className="p-6 sm:p-9">
            <div className="rounded-2xl border border-slate-100 bg-[#f8f9fc] p-5">
              <div className="mb-5 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Cancelled Transaction
                </span>
                <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-600">
                  CANCELLED
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-[#5145cd]">
                  <TrainFront size={25} />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-bold text-[#29235b]">
                    {payment.trainName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Train No. {payment.trainNumber}
                  </p>
                </div>
              </div>

              <div className="my-5 flex items-center gap-3 text-sm font-semibold text-slate-600">
                <span className="min-w-0 truncate">{payment.fromStation}</span>
                <span className="h-px flex-1 border-t border-dashed border-slate-300" />
                <span className="min-w-0 truncate text-right">{payment.toStation}</span>
              </div>

              <div className="border-t border-dashed border-slate-200 pt-4">
                <p className="text-xs text-slate-400">TRANSACTION ID</p>
                <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-700">
                  {payment.transactionId}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-5">
                <span className="text-sm font-medium text-slate-500">
                  Transaction Amount
                </span>
                <span className="text-xl font-extrabold text-[#29235b]">
                  {formatAmount(payment.amountMinor)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex gap-3 rounded-xl bg-indigo-50 p-4">
              <CircleHelp className="shrink-0 text-indigo-600" size={20} />
              <p className="text-xs leading-5 text-indigo-800">
                Your payment was cancelled before completion. Check your
                booking status before starting another payment.
              </p>
            </div>

            <div className="mt-7 flex flex-col gap-3">
              <Link
                href="/dashboard/passenger/bookings"
                className="flex items-center justify-center gap-2 rounded-xl bg-[#5145cd] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#4035b3]"
              >
                <Ticket size={17} />
                View My Booking
                <ArrowRight size={16} />
              </Link>

              <Link
                href="/dashboard/passenger/payments"
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-4 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
              >
                <CreditCard size={17} />
                Payment History
              </Link>

              <Link
                href="/"
                className="mt-1 flex items-center justify-center gap-2 text-sm font-semibold text-slate-400 transition hover:text-[#5145cd]"
              >
                <ArrowLeft size={15} />
                Back to Home
              </Link>
            </div>
          </div>
        </section>

        <p className="mt-7 text-center text-xs text-slate-400">
          Changed your mind? You can explore trains and book again anytime.
        </p>
      </div>
    </main>
  );
}

export default function PaymentCancelPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f5f7fb] text-sm text-slate-500">
          Loading payment information...
        </div>
      }
    >
      <CancelContent />
    </Suspense>
  );
}
