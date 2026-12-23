
"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  ShieldCheck,
  Ticket,
  TrainFront,
  UsersRound,
} from "lucide-react";
import { getMyPayments } from "@/lib/api/booking";
import { resolvePaymentResultScreen } from "@/lib/payment-outcome";

interface PaymentInfo {
  id: string;
  transactionId: string;
  trainName: string;
  trainNumber: string;
  fromStation: string;
  toStation: string;
  journeyDate: string;
  quantity: number;
  coachLabel: string | null;
  amountMinor: number;
  currency: string;
  status: string;
  bookingStatus: string | null;
  notice: string | null;
  paymentDate: string;
}

function SuccessContent() {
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

        if (matchedPayment.status !== "SUCCEEDED") {
          setError("Your payment has not been confirmed yet.");
          return;
        }

        setPayment(matchedPayment);
      } catch {
        if (active) {
          setError("Unable to verify your payment. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    verifyPayment();

    return () => {
      active = false;
    };
  }, [paymentId]);

  const formatAmount = (amountMinor: number) => {
    return `৳${(amountMinor / 100).toLocaleString("en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const formatDate = (date: string) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleDateString("en-BD", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f3ff] px-4">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />
          <p className="font-medium text-slate-600">
            Verifying your payment...
          </p>
        </div>
      </main>
    );
  }

  if (error || !payment) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f3ff] px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-violet-100 bg-white p-8 text-center shadow-xl shadow-violet-100/60">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50">
            <Clock3 size={30} className="text-amber-600" />
          </div>

          <h1 className="text-2xl font-bold text-[#25204a]">
            Payment Verification
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            {error || "Payment information is not available."}
          </p>

          <Link
            href="/dashboard/passenger/payments"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#5145cd] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4035b3]"
          >
            View My Payments
            <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  }

  const resultScreen = resolvePaymentResultScreen(payment);

  if (resultScreen === "PAID_UNCONFIRMED") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f3ff] px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-violet-100 bg-white p-8 text-center shadow-xl shadow-violet-100/60">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50">
            <Clock3 size={30} className="text-amber-600" />
          </div>

          <h1 className="text-2xl font-bold text-[#25204a]">
            Payment Received
          </h1>

          <p className="mt-3 text-sm font-semibold leading-6 text-amber-700">
            {payment.notice}
          </p>

          <p className="mt-3 text-xs leading-5 text-slate-500">
            Transaction ID:{" "}
            <span className="break-all font-mono font-semibold text-[#5145cd]">
              {payment.transactionId}
            </span>
          </p>

          <Link
            href="/dashboard/passenger/payments"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#5145cd] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4035b3]"
          >
            View My Payments
            <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  }

  if (resultScreen !== "CONFIRMED") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f3ff] px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-violet-100 bg-white p-8 text-center shadow-xl shadow-violet-100/60">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50">
            <Clock3 size={30} className="text-amber-600" />
          </div>

          <h1 className="text-2xl font-bold text-[#25204a]">
            Booking Not Confirmed
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            We received your payment, but this booking is not confirmed. Please
            check your booking and payment history for the latest status.
          </p>

          <p className="mt-3 text-xs leading-5 text-slate-500">
            Transaction ID:{" "}
            <span className="break-all font-mono font-semibold text-[#5145cd]">
              {payment.transactionId}
            </span>
          </p>

          <Link
            href="/dashboard/passenger/bookings"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#5145cd] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4035b3]"
          >
            View My Bookings
            <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f4f3ff] px-4 py-10 sm:px-6 lg:py-16">
      {/* Background decoration */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-violet-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-indigo-200/40 blur-3xl" />

      <div className="relative mx-auto max-w-3xl">
        {/* Brand */}
        <Link
          href="/"
          className="mb-10 inline-flex items-center gap-2 text-xl font-extrabold tracking-tight text-[#29235b]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5145cd] text-white">
            <TrainFront size={21} />
          </span>
          RailWay
        </Link>

        {/* Success heading */}
        <section className="mb-9 text-center">
          <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-0 animate-ping rounded-full bg-emerald-200/50 [animation-duration:2.5s]" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-[6px] border-white bg-emerald-500 text-white shadow-xl shadow-emerald-200">
              <Check size={42} strokeWidth={3} />
            </div>
          </div>

          <p className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-emerald-600">
            Transaction Completed
          </p>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#29235b] sm:text-4xl">
            You&apos;re ready to travel!
          </h1>

          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500 sm:text-base">
            Your payment has been verified and your train booking is confirmed.
          </p>
        </section>

        {/* Ticket card */}
        <section className="overflow-hidden rounded-[28px] bg-white shadow-2xl shadow-indigo-200/50">
          {/* Ticket top */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#39318e] via-[#5145cd] to-[#7259e8] px-6 py-7 text-white sm:px-9">
            <div className="absolute -right-10 -top-20 h-52 w-52 rounded-full border-[30px] border-white/5" />
            <div className="absolute -bottom-24 right-24 h-44 w-44 rounded-full border-[24px] border-white/5" />

            <div className="relative flex items-start justify-between gap-4">
              <div>
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-violet-200">
                  <Ticket size={16} />
                  E-Ticket Confirmation
                </div>

                <h2 className="text-2xl font-bold sm:text-3xl">
                  {payment.trainName}
                </h2>

                <p className="mt-1 text-sm text-violet-200">
                  Train No. {payment.trainNumber}
                </p>
              </div>

              <div className="rounded-2xl border border-white/20 bg-white/10 p-3 backdrop-blur-sm">
                <TrainFront size={30} />
              </div>
            </div>

            <div className="relative mt-9 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div>
                <p className="mb-2 text-xs text-violet-200">FROM</p>
                <h3 className="text-xl font-bold sm:text-2xl">
                  {payment.fromStation}
                </h3>
              </div>

              <div className="flex items-center gap-1 text-violet-200">
                <div className="h-px w-5 bg-white/50 sm:w-10" />
                <TrainFront size={21} />
                <div className="h-px w-5 bg-white/50 sm:w-10" />
              </div>

              <div className="text-right">
                <p className="mb-2 text-xs text-violet-200">TO</p>
                <h3 className="text-xl font-bold sm:text-2xl">
                  {payment.toStation}
                </h3>
              </div>
            </div>
          </div>

          {/* Ticket perforation */}
          <div className="relative flex items-center">
            <div className="absolute -left-3 h-6 w-6 rounded-full bg-[#f4f3ff]" />
            <div className="mx-6 w-full border-t-2 border-dashed border-slate-200 sm:mx-9" />
            <div className="absolute -right-3 h-6 w-6 rounded-full bg-[#f4f3ff]" />
          </div>

          {/* Ticket details */}
          <div className="px-6 py-7 sm:px-9">
            <div className="grid grid-cols-2 gap-x-6 gap-y-7">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-400">
                  <CalendarDays size={15} />
                  JOURNEY DATE
                </div>
                <p className="text-sm font-bold text-[#29235b]">
                  {formatDate(payment.journeyDate)}
                </p>
              </div>

              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-400">
                  <Ticket size={15} />
                  PASSENGERS
                </div>
                <p className="text-sm font-bold text-[#29235b]">
                  {payment.quantity} Tickets
                </p>
              </div>

              {payment.coachLabel && (
                <div className="col-span-2">
                  <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-400">
                    <UsersRound size={15} />
                    COACH
                  </div>
                  <p className="text-sm font-bold text-[#29235b]">
                    Coach {payment.coachLabel}
                  </p>
                </div>
              )}

              <div className="col-span-2">
                <div className="mb-2 text-xs font-medium text-slate-400">
                  TRANSACTION ID
                </div>
                <p className="break-all font-mono text-xs font-semibold text-[#5145cd]">
                  {payment.transactionId}
                </p>
              </div>
            </div>

            <div className="my-7 border-t border-slate-100" />

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  Total Paid
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Payment via SSLCommerz
                </p>
              </div>

              <p className="text-2xl font-extrabold text-[#5145cd]">
                {formatAmount(payment.amountMinor)}
              </p>
            </div>

            <div className="mt-6 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3">
              <ShieldCheck size={19} className="shrink-0 text-emerald-600" />
              <p className="text-xs font-semibold text-emerald-700">
                Payment verified. Booking confirmed.
              </p>
              <CheckCircle2 size={17} className="ml-auto shrink-0 text-emerald-600" />
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/dashboard/passenger/bookings"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#5145cd] px-6 py-4 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:bg-[#4035b3]"
          >
            View My Bookings
            <ArrowRight size={17} />
          </Link>

          <Link
            href="/dashboard/passenger/tickets"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-6 py-4 text-sm font-bold text-[#5145cd] transition hover:bg-violet-50"
          >
            My Tickets
            <Ticket size={17} />
          </Link>
        </div>

        <p className="mt-7 text-center text-xs text-slate-400">
          Thank you for choosing RailWay. Have a safe journey!
        </p>
      </div>
    </main>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f4f3ff] text-sm text-slate-500">
          Loading payment details...
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
