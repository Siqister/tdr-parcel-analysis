import assert from "node:assert/strict"
import { test } from "node:test"
import { readFileSync } from "node:fs"
import { scaleFor } from "../src/coloring.js"

const { coloring } = JSON.parse(readFileSync("src/config.json"))
const scale = (key, values) => scaleFor(coloring.attributes.find(a => a.key === key), values, coloring)

test("land use groups and missing codes", () => {
  const { rows } = scale("LandUse", ["01", "02", "03", "04", "05", null])
  assert.deepEqual(rows.map(r => r.count), [3, 1, 1, 0, 0, 0, 0, 0, 0, 1])
  assert.equal(rows[1].color, "#ffb347")
})

test("quantiles merge tied boundaries, preserve zeroes and omit nulls", () => {
  const { rows } = scale("BuiltFAR", [null, 0, 0, 0, 0, 0, 1, 2, 2, 3, 5])
  assert.deepEqual(rows.map(r => r.count), [6, 2, 2, 1])
  assert.equal(scale("LotArea", [null]).expression, coloring.missing)
  assert.equal(scale("LotArea", [5, 5]).rows.length, 1)
})

test("continuous scales distinguish unknown year and valid zero FAR", () => {
  const years = scale("YearBuilt", [null, 0, 1900, 2020])
  assert.equal(years.gradient.low, 1900)
  assert.equal(years.rows[0].count, 2)
  assert.equal(scale("CommFAR", [0, 5]).gradient.low, 0)
})
