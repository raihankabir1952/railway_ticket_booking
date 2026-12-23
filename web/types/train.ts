
export type TrainOffDay =
  | "SATURDAY"
  | "SUNDAY"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"

export interface TrainCoach {
  label: string
  seatCapacity: number
}

export interface Train {
  id: string
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  fare: {
    amountMinor: number
    currency: "BDT"
  }
  coaches?: TrainCoach[]
  capacity: number
  remainingSeats: number
  operatorId: string
  createdAt: string
  updatedAt: string
  status: "ACTIVE" | "INACTIVE"
  offDays?: TrainOffDay[]
}

export interface TrainWriteInput {
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  coaches: TrainCoach[]
  fare: {
    amountMinor: number
    currency: "BDT"
  }
  offDays: TrainOffDay[]
}

export interface TrainDetails {
  id: string
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  timezone?: string
  fare: {
    amountMinor: number
    currency: "BDT"
  }
  coaches?: TrainCoach[]
  capacity: number
  confirmedCount?: number | null
  remainingSeats?: number | null
  createdAt?: string
  updatedAt?: string
  offDays?: TrainOffDay[]
}

export interface TrainRoutePoint {
  name: string
  arrivalTime: string | null
  departureTime: string | null
  fareFromPreviousMinor: number
}

export interface TrainSearchResult {
  id: string
  name: string
  number: string
  origin: string
  destination: string
  route?: TrainRoutePoint[]
  boardingStation: string
  destinationStation: string
  departureTime: string | null
  arrivalTime: string | null
  journeyDurationMinutes: number | null
  fare: {
    amountMinor: number
    currency: "BDT"
  }
}

export interface PublicTrainDetails extends TrainDetails {
  status: "ACTIVE"
  route: TrainRoutePoint[]
}

// Public catalog listing item. Owners, counters and internal fields are not
// exposed by the API.
export interface PublicTrainSummary {
  id: string
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  fare: {
    amountMinor: number
    currency: "BDT"
  }
  coaches?: TrainCoach[]
  capacity: number
  remainingSeats: number
  status: "ACTIVE"
  offDays?: TrainOffDay[]
  advisory: true
}
