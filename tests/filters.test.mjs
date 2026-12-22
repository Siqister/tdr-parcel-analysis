import test from "node:test"
import assert from "node:assert/strict"
import { choicesFor, evaluate, filterOpacity, groupMatches } from "../src/filters.js"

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

test("map opacity covers no, zero, partial, majority and full matches", () => {
  const features = ["A", "B", "C"].map(BBL => ({ properties: { BBL } }))
  const opacity = ids => filterOpacity(new Set(ids), features)
  assert.equal(filterOpacity(null, features), 1)
  assert.equal(opacity([]), 0.15)
  assert.deepEqual(opacity(["B"]), ["match", ["get", "BBL"], ["B"], 1, 0.15])
  assert.deepEqual(opacity(["A", "B"]), ["match", ["get", "BBL"], ["C"], 0.15, 1])
  assert.equal(opacity(["A", "B", "C"]), 1)
})

test("group filters intersect the base extract and never count unmatched lots", () => {
  const lots = { A: { x: "Y", y: "" }, B: { x: "Y", y: "Y" }, Missing: { y: "Y" } }
  const parcels = ["A", "B", "C"].map(BBL => ({ BBL }))
  for (const all of [false, true]) {
    assert.equal(groupMatches(lots, [], all), null)
    const selected = groupMatches(lots, ["x", "y"], all)
    const group = { active: true, matches: i => selected.has(parcels[i].BBL) }
    assert.deepEqual([...evaluate([group], parcels).matches], all ? ["B"] : ["A", "B"])
  }
  assert.equal(groupMatches(lots, ["empty"], false).size, 0)
})
