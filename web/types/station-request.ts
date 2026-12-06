
export type StationRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export interface StationRequest {
  _id: string;
  name: string;
  code: string;
  division: string;
  requestedBy: string;
  status: StationRequestStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStationRequestInput {
  name: string;
  code: string;
  division: string;
}
