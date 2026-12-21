import { describe, expect, it } from "vitest";
import { idsOf } from "./pending";

describe("idsOf", () => {
  it("reads ids from the shapes mutations take", () => {
    expect(idsOf("abc")).toEqual(["abc"]);
    expect(idsOf({ id: "g1", price: 3 })).toEqual(["g1"]);
    expect(idsOf({ bill: { id: "b1" }, amount: 10 })).toEqual(["b1"]);
    expect(idsOf({ name: "Milk", quantity: 1 })).toEqual([]);
    expect(idsOf(undefined)).toEqual([]);
  });
});
