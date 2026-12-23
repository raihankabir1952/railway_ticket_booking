import assert from "node:assert/strict"
import { test } from "node:test"

import {
  canSubmitCoachSelection,
  findCoachByKey,
  getSelectableCoachLimit,
  isCoachSelectable,
} from "./coach-selection.ts"

const coaches = [
  {
    key: "A",
    label: "A",
    capacity: 40,
    bookedSeats: 36,
    availableSeats: 4,
  },
  {
    key: "B",
    label: "B",
    capacity: 40,
    bookedSeats: 10,
    availableSeats: 30,
  },
]

test("requires an explicit coach selection when coaches are configured", () => {
  assert.equal(canSubmitCoachSelection(coaches, null, 2), false)
  assert.equal(canSubmitCoachSelection(coaches, "A", 2), true)
  assert.equal(canSubmitCoachSelection(coaches, "UNKNOWN", 2), false)
})

test("blocks a selected coach with insufficient available capacity", () => {
  assert.equal(isCoachSelectable(findCoachByKey(coaches, "A"), 4), true)
  assert.equal(isCoachSelectable(findCoachByKey(coaches, "A"), 5), false)
  assert.equal(canSubmitCoachSelection(coaches, "A", 5), false)
  assert.equal(canSubmitCoachSelection(coaches, "B", 5), true)
})

test("keeps legacy trains without configured coaches compatible", () => {
  assert.equal(canSubmitCoachSelection([], null, 3), true)
  assert.equal(getSelectableCoachLimit([], null, 12), 12)
})

test("limits quantity by the selected coach, or the best available coach", () => {
  assert.equal(getSelectableCoachLimit(coaches, null, 34), 30)
  assert.equal(getSelectableCoachLimit(coaches, "A", 34), 4)
  assert.equal(getSelectableCoachLimit(coaches, "B", 34), 30)
})
