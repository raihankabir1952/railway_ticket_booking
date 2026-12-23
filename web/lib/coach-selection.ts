export interface CoachSelectionOption {
  key: string
  label: string
  capacity: number
  bookedSeats: number
  availableSeats: number
}

export function findCoachByKey<T extends { key: string }>(
  coaches: readonly T[],
  coachKey: string | null,
): T | null {
  if (!coachKey) return null

  return coaches.find((coach) => coach.key === coachKey) ?? null
}

export function isCoachSelectable(
  coach: { availableSeats: number } | null,
  quantity: number,
): boolean {
  return (
    coach !== null &&
    Number.isSafeInteger(quantity) &&
    quantity > 0 &&
    coach.availableSeats >= quantity
  )
}

export function canSubmitCoachSelection(
  coaches: readonly CoachSelectionOption[],
  selectedCoachKey: string | null,
  quantity: number,
): boolean {
  // Trains without coach configuration preserve the legacy aggregate flow.
  if (coaches.length === 0) return true

  return isCoachSelectable(
    findCoachByKey(coaches, selectedCoachKey),
    quantity,
  )
}

export function getSelectableCoachLimit(
  coaches: readonly CoachSelectionOption[],
  selectedCoachKey: string | null,
  aggregateAvailableSeats: number,
): number {
  if (coaches.length === 0) return Math.max(0, aggregateAvailableSeats)

  const selectedCoach = findCoachByKey(coaches, selectedCoachKey)
  if (selectedCoach) return Math.max(0, selectedCoach.availableSeats)

  return coaches.reduce(
    (maximum, coach) => Math.max(maximum, coach.availableSeats),
    0,
  )
}
