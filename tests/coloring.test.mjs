import { createExpression } from "@maplibre/maplibre-gl-style-spec"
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

// Evaluate the generated expression with MapLibre, independently of the legend.
function colorsFor(key, expression, values) {
  const compiled = createExpression(expression)
  assert.equal(compiled.result, "success")
  return values.map(value => compiled.value.evaluate({ zoom: 0 }, { properties: { [key]: value } }))
}

test("presence colors and counts agree for recorded, empty and missing values", () => {
  const values = [null, "LP-123", "", "LP-456"]
  const { rows, expression } = scale("Landmark", values)
  assert.deepEqual(rows.map(r => [r.label, r.count]), [["Recorded", 2], ["Not recorded", 2]])
  const [yes, no] = rows.map(r => r.color)
  assert.notEqual(yes, no)
  assert.deepEqual(colorsFor("Landmark", expression, values), [no, yes, no, yes])
})

test("distinct zoning colors follow the primary code legend, including missing", () => {
  const values = ["R8", "C6-1", null, "R8"]
  const { rows, expression } = scale("ZoneDist1", values)
  assert.deepEqual(rows.map(r => [r.label, r.count]), [["C6-1", 1], ["R8", 2], ["Missing", 1]])
  const [commercial, residential] = rows.map(r => r.color)
  assert.notEqual(commercial, residential)
  assert.deepEqual(colorsFor("ZoneDist1", expression, values),
    [residential, commercial, coloring.missing, residential])
})

test("quantile steps agree with inclusive legend ends and keep ties together", () => {
  const values = [0, 1, 1, 3, 4, 5, 8, 8, 10, 12, null]
  const { rows, expression } = scale("BuiltFAR", values)
  assert.deepEqual(rows.slice(0, -1).map(r => r.end), [0, 3, 5, 8, 12])
  const expected = values.map(v => v === null ? coloring.missing : rows.find(r => v <= r.end).color)
  assert.deepEqual(colorsFor("BuiltFAR", expression, values), expected)
})

test("tree fills follow map scales including missing data and numeric edges", () => {
  for (const attr of coloring.attributes) {
    const key = attr.key
    const values = attr.scale === "categories" ? ["01", "04", null]
      : ["presence","distinct"].includes(attr.scale) ? ["A","B",null]
      : [null, 0, 1, 2, 3, 4, 5, 6, 7, 8]
    const {fill, expression} = scale(key, values)
    if (["continuous", "diverging"].includes(attr.scale)) {
      const compiled = createExpression(expression, {type: "color"})
      assert.equal(compiled.result, "success")
      for (const value of values) {
        const properties = {[key]: value}
        const color = compiled.value.evaluate({zoom: 0}, {properties})
        const rgb = fill(properties).slice(1).match(/../g).map(c => parseInt(c, 16))
        // Half-channel values round either way at floating point precision.
        for (const [i, channel] of [color.r, color.g, color.b].entries()) {
          assert.ok(Math.abs(channel * 255 - rgb[i]) <= 0.500001)
        }
      }
      continue
    }
    const mapped = colorsFor(key, expression, values)
    values.forEach((value, i) => {
      const color = fill({[key]: value})
      assert.equal(color, mapped[i])
    })
  }
})

test("underbuilt colors anchor zero between unequal extremes and keep null distinct", () => {
  for (const key of ["UnderFAR", "UnderPct"]) {
    for (const values of [[-378.2, -12, 0, 35, 100, null], [-2,0], [0,0], [0,5]]) {
      const {fill, expression, gradient} = scale(key, values)
      const compiled = createExpression(expression, {type:"color"})
      assert.equal(compiled.result, "success")
      assert.equal(fill({[key]:0}), gradient.ramp[2])
      for (const v of values) {
        const properties = {[key]:v}
        const c = compiled.value.evaluate({zoom:0}, {properties})
        const rgb = fill(properties).slice(1).match(/../g).map(hex => parseInt(hex,16))
        for (const [i, x] of [c.r,c.g,c.b].entries()) assert.ok(Math.abs(x * 255 - rgb[i]) <= 0.500001)
      }
    }
  }
})
