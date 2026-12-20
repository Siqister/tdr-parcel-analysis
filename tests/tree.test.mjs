import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { districts, width } from "../src/tree.js"

const rules = JSON.parse(readFileSync("src/zoning-tree-config.json"))
const lot = (BBL, attrs) => ({ properties: { BBL, ZoneDist1: "R8", ...attrs } })

test("special branches take priority over the combined commercial fallback", () => {
  const [r8, other] = districts(rules, [
    lot("3", {Overlay1:"C2-5"}), lot("1", {SPDist1:"EC-2", Overlay1:"C1-5"}),
    lot("2", {SPDist1:"CL", Overlay1:"C2-5"}), lot("4", {SPDist1:"PI", Overlay1:"C1-5"}),
    lot("5", {ZoneDist1:"R8A", ZoneDist2:"R8"}), lot("6", {SPDist1:"EC-3"}),
  ])
  assert.deepEqual(r8.children[0].own.map(p => p.BBL), ["1","3"])
  assert.equal(r8.children[1].children[0].own[0].BBL, "2")
  assert.equal(r8.children[2].own[0].BBL, "4")
  assert.equal(r8.own[0].BBL, "6")
  assert.equal(other.own[0].BBL, "5")
  assert.throws(() => districts(rules, [lot("7", {SPDist1:"CL", SPDist2:"L"})]), /Ambiguous/)
})

test("rectangle width scales by square root and stays bounded", () => {
  assert.equal(width(6400), 2 * width(1600))
  assert.equal(width(1600), 8)
  assert.equal(width(null), 6)
  assert.equal(width(36590000), 66)
})

test("combined special districts win in either field order, even with a competing overlay", () => {
  for (const [SPDist1, SPDist2] of [["MP", "PI"], ["PI", "MP"]]) {
    const [root] = districts(rules, [lot("1", {ZoneDist1:"R10", SPDist1, SPDist2, Overlay1:"C1-5"})])
    assert.deepEqual(root.children[0].rule.special.slice().sort(), ["MP", "PI"])
    assert.equal(root.children[0].children[0].own[0].BBL, "1")
  }
})

test("R8B height-only, overlay-only and combined lots occupy separate rows within MP", () => {
  const mp = {ZoneDist1:"R8B", SPDist1:"MP"}
  const [root] = districts(rules, [
    lot("1", {...mp, LtdHeight:"LH-1A"}),
    lot("2", {...mp, Overlay1:"C1-5"}),
    lot("3", {...mp, LtdHeight:"LH-1A", Overlay1:"C1-5"}),
  ])
  assert.deepEqual(root.children[0].children.map(n => n.own.map(p => p.BBL)), [["1"],["2"],["3"]])
})

test("East Harlem and transit designations keep a joint path in R7A", () => {
  const [root] = districts(rules, [lot("1", {ZoneDist1:"R7A", SPDist1:"EHC", SPDist2:"TA", Overlay1:"C2-5"})])
  assert.deepEqual(root.children[0].rule.special.slice().sort(), ["EHC", "TA"])
  assert.equal(root.children[0].children[0].own.length, 1)
})
