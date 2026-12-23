import type { TrainCoach } from "@/types/train"

export interface DateCoachInventory {
  label: string
  defaultCapacity: number
  capacity: number
  isOverride: boolean
}

export interface DateInventorySummary {
  journeyDate: string
  coaches: DateCoachInventory[]
  defaultTotalCapacity: number
  totalCapacity: number
  confirmedSeats: number
  reservedSeats: number
  occupiedSeats: number
  availableSeats: number
}

export interface InventoryTrainSummary {
  id: string
  name: string
  number: string
  capacity: number
  coaches: TrainCoach[]
}

export interface TrainCoachInventory {
  train: InventoryTrainSummary
  legacy: boolean
  days: DateInventorySummary[]
}

export interface CoachCapacityUpdate {
  label: string
  capacity: number
}
