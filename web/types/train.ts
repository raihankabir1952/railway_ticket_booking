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
