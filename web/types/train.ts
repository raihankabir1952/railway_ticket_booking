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
  capacity: number
  remainingSeats: number
  operatorId: string
  createdAt: string
  updatedAt: string
  status: "ACTIVE" | "INACTIVE"
}

export interface TrainWriteInput {
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  capacity: number
  fare: {
    amountMinor: number
    currency: "BDT"
  }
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
  capacity: number
  confirmedCount?: number | null
  remainingSeats?: number | null
  createdAt?: string
  updatedAt?: string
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
