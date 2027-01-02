import { authenticatedFetch } from "@/lib/api/auth-fetch"
import { getApiBaseUrl } from "@/lib/api/base-url"

const apiBaseUrl = getApiBaseUrl()

    
export interface AdminDashboardSummary {
  totalUsers: number;
  totalPassengers: number;
  totalOperators: number;
  totalAdmins: number;
  totalTrains: number;
  activeTrains: number;
  totalBookings: number;
  confirmedBookings: number;
  totalRevenueMinor: number;
}

export interface AdminMonthlySummary {
  month: string;
  totalBookings: number;
  totalRevenueMinor: number;
}

export interface AdminTopRevenueTrain {
  trainId: string;
  trainName: string;
  trainNumber: string;
  operatorName: string;
  totalBookings: number;
  ticketsSold: number;
  totalRevenueMinor: number;
}

export interface AdminDashboardAnalytics {
  summary: AdminDashboardSummary;
  monthlySummary: AdminMonthlySummary[];
  topRevenueTrains: AdminTopRevenueTrain[];
}

export async function getAdminDashboardAnalytics(
  signal?: AbortSignal,
): Promise<AdminDashboardAnalytics> {
  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/payments/admin/dashboard-analytics`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    let message = `Request failed with status ${response.status}.`;

    try {
      const payload = await response.json();
      message =
        payload.message ||
        payload.error?.message ||
        message;
    } catch {
      // Keep default error message
    }

    throw new Error(message);
  }

  const payload: {
    message: string;
    data: AdminDashboardAnalytics;
  } = await response.json();

  return payload.data;
}
