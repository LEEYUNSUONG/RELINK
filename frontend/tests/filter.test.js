import { test } from "node:test";
import assert from "node:assert/strict";
import { filterItems } from "../src/data.js";
const items = [
  {
    id: 1,
    kind: "lost",
    status: "ACTIVE",
    name: "검정 이어폰",
    description: "별 스티커",
    categoryCode: "E",
    occurredOn: "2026-01-01",
  },
  {
    id: 2,
    kind: "found",
    status: "ACTIVE",
    name: "지갑",
    description: "검정",
    categoryCode: "ETC",
    occurredOn: "2026-01-02",
  },
  {
    id: 3,
    kind: "found",
    status: "RETURNED",
    name: "책",
    description: "",
    categoryCode: "BOOK",
    occurredOn: "2026-01-02",
  },
];
test("combines category, kind and Korean keyword filters", () =>
  assert.deepEqual(
    filterItems(items, { kind: "lost", category: "E", query: "스티커" }).map(
      (i) => i.id,
    ),
    [1],
  ));
test("returned tab excludes active records", () =>
  assert.deepEqual(
    filterItems(items, { kind: "returned" }).map((i) => i.id),
    [3],
  ));
test("orders lost and found together by creation time, not id", () => {
  const mixed = [
    {
      id: 100,
      kind: "lost",
      status: "ACTIVE",
      name: "a",
      description: "",
      createdAt: "2026-01-01T00:00:00",
    },
    {
      id: 1,
      kind: "found",
      status: "ACTIVE",
      name: "b",
      description: "",
      createdAt: "2026-01-02T00:00:00",
    },
  ];
  assert.deepEqual(
    filterItems(mixed, {}).map((i) => i.id),
    [1, 100],
  );
  assert.deepEqual(
    filterItems(mixed, { sort: "oldest" }).map((i) => i.id),
    [100, 1],
  );
});
test("ignores surrounding spaces in the keyword", () =>
  assert.deepEqual(
    filterItems(items, { query: " 스티커 " }).map((i) => i.id),
    [1],
  ));
test("empty search and reverse ordering", () => {
  assert.equal(filterItems(items, { query: "없는물건" }).length, 0);
  assert.deepEqual(
    filterItems(items, { sort: "oldest" }).map((i) => i.id),
    [1, 2, 3],
  );
});
