import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { districts, width, streetGroups } from "../src/tree.js"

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

test("commercial coverage reconciles every source designation and parcel", () => {
  const { features } = JSON.parse(readFileSync("data/prepared/parcels.geojson"))
  const commercial = features.filter(f => f.properties.ZoneDist1.startsWith("C"))
  const roots = districts(rules, commercial)
  assert.equal(roots.length, 25)
  const seen = new Set()
  let limited = 0, splitOverlays = 0
  function verify(node, path = []) {
    const { rule, children, own, lots } = node
    const steps = [...path, rule]
    assert.ok(rule.title && rule.summary, node.code ?? rule.title)
    const sources = Object.values(rule.sources)
    assert.ok(sources.length && sources.every(url => new URL(url).origin === "https://zr.planning.nyc.gov"))
    assert.ok(children.every(child => rule.branches.includes(child.rule) && child.lots.length))
    assert.equal(lots.length, own.length + children.reduce((sum, child) => sum + child.lots.length, 0))
    const special = new Set(steps.flatMap(step => step.special ?? []))
    const height = steps.find(step => step.limitedHeight)?.limitedHeight
    for (const p of own) {
      assert.ok(!seen.has(p.BBL), p.BBL)
      seen.add(p.BBL)
      const codes = [p.SPDist1, p.SPDist2, p.SPDist3].filter(code =>
        code && !["EC-2", "EC-3"].includes(code))
      assert.deepEqual(special, new Set(codes), p.BBL)
      assert.equal(height ?? null, p.LtdHeight, p.BBL)
      if (height) limited++
      if (p.Overlay1) {
        assert.ok(!steps.some(step => step.overlay))
        if (p.BBL === "1007460079") {
          assert.equal(p.ZoneDist1, "C1-6A")
          assert.equal(p.ZoneDist2, null)
          continue
        }
        assert.equal(p.SplitZone, "Y")
        assert.ok(p.ZoneDist2.startsWith("R"))
        splitOverlays++
      }
    }
    for (const child of children) verify(child, steps)
  }
  for (const root of roots) verify(root)
  assert.equal(seen.size, 1875)
  assert.equal(limited, 0)
  assert.equal(splitOverlays, 18)
})

test("Part B covers every primary code with sourced paths and one placement per BBL", () => {
  const { features } = JSON.parse(readFileSync("data/prepared/parcels.geojson"))
  const roots = districts(rules, features)
  assert.equal(roots.length, 43)
  assert.deepEqual(new Set(roots.map(root => root.code)), new Set(features.map(f => f.properties.ZoneDist1)))
  const seen = new Set()
  function visit({ rule, children, own, lots }, code, path = []) {
    assert.ok(rule.title && rule.summary && Object.keys(rule.sources).length, code)
    assert.ok(children.every(child => rule.branches.includes(child.rule) && child.lots.length), code)
    assert.equal(lots.length, own.length + children.reduce((sum, child) => sum + child.lots.length, 0))
    const steps = [...path, rule]
    for (const p of own) {
      assert.equal(p.ZoneDist1, code)
      assert.ok(!seen.has(p.BBL), p.BBL)
      seen.add(p.BBL)
      if (code.startsWith("M")) {
        const special = [p.SPDist1, p.SPDist2, p.SPDist3].filter(Boolean)
        assert.deepEqual(new Set(steps.flatMap(step => step.special ?? [])), new Set(special), p.BBL)
        assert.ok(!steps.some(step => step.overlay))
      }
    }
    for (const child of children) visit(child, code, steps)
  }
  for (const root of roots) visit(root, root.code)
  assert.equal(seen.size, 7792)
  assert.equal(seen.size, features.length)
})

test("districts follow configuration order before naturally sorted unknown codes", () => {
  const config = {R8: {}, C1: {}, R7: {}}
  const features = ["Z10", "C1", "Z2", "R8"].map((ZoneDist1,i) => lot(String(i), {ZoneDist1}))
  assert.deepEqual(districts(config, features).map(root => root.code), ["R8", "C1", "Z2", "Z10"])
})

test("wide street subgroups are ordered, conditional and never duplicate a BBL", () => {
  const parcels = ["Partial", "None", "Full"].map((wide_streets_status, i) =>
    lot(String(i), {wide_streets_status}).properties)
  for (const rule of [rules.R8, rules.R9A, rules["C4-6A"], rules.R8.branches.find(b => b.special === "CL")]) {
    assert.deepEqual(streetGroups(rule, parcels).map(g => g.lots.map(p => p.BBL)), [["1"], ["0","2"]])
  }
  for (const rule of [rules.R7B, rules.R8A, rules.R8B, rules["C1-6A"], rules.PARK]) {
    assert.deepEqual(streetGroups(rule, parcels), [{lots:parcels}])
  }
  assert.equal(streetGroups(rules.R8, parcels.slice(0,1)).length, 1)
  assert.equal(streetGroups(rules.R8, [...parcels, {}]).length, 1)
})
