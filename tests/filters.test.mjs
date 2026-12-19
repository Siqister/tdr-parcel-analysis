import test from "node:test"
import assert from "node:assert/strict"
import { choicesFor, evaluate } from "../src/filters.js"

test("district options include secondary-only codes once per parcel", () => {
  const data = [
    { zone: "R8", second: "R8" },
    { zone: "R8", second: "C6-1" },
    { zone: null, second: "  " },
  ]
  const { choices } = choicesFor({ key: "zone", also: ["second"] }, data)
  assert.deepEqual(choices, [["R8"], ["R8", "C6-1"], ["Missing"]])
})

test("one failed condition contributes only to its own menu", () => {
  const parcels = ["A", "B", "C", "D"].map(BBL => ({ BBL }))
  const first = { active: true, matches: i => i < 2 }
  const second = { active: true, matches: i => i % 2 === 0 }
  const { matches, excludedBy } = evaluate([first, second], parcels)
  assert.deepEqual([...matches], ["A"])
  assert.deepEqual(excludedBy, [null, second, first, "multiple"])
})
