import assert from "node:assert/strict"
import { test } from "node:test"
import { areaSelection, centroid, contains } from "../src/selection.js"

const point = ([x, y]) => ({ x, y })
const square = (x, s) => [[x, 0], [x+s, 0], [x+s, s], [x, s], [x, 0]]

test("centroids weight pieces by area and subtract holes regardless of winding", () => {
  const outer = square(0, 4)
  const hole = square(1, 1).map(([x,y]) => [x, y+1])
  for (const ring of [hole, [...hole].reverse()]) {
    const geometry = { type: "Polygon", coordinates: [outer, ring] }
    assert.deepEqual(centroid(geometry, point), { x: 30.5/15, y: 30.5/15 })
  }
  const pieces = [[outer], [square(6, 2).reverse()]]
  assert.deepEqual(centroid({ type: "MultiPolygon", coordinates: pieces }, point), { x: 3, y: 1.8 })
})

test("concave areas include edges and vertices but exclude the notch", () => {
  const polygon = [[0,0], [4,0], [4,4], [2,2], [0,4]].map(point)
  for (const p of [[0,0], [2,0], [3,3], [1,2]]) assert.ok(contains(polygon, point(p)))
  for (const p of [[2,3], [5,2]]) assert.ok(!contains(polygon, point(p)))
})

test("area selection checks centers, filters new members and preserves prior IDs on union", () => {
  const points = [["a", point([1,1])], ["b", point([3,3])], ["c", point([7,7])]]
  const polygon = square(0, 4).map(point)
  const matches = new Set(["b","c"])
  const previous = new Set(["a"])
  assert.deepEqual(areaSelection(points, polygon, matches, previous, false), new Set(["b"]))
  assert.deepEqual(areaSelection(points, polygon, matches, previous, true), new Set(["a","b"]))
  assert.deepEqual(areaSelection(points, polygon, new Set(), previous, false), new Set())
  assert.deepEqual(previous, new Set(["a"]))
})
