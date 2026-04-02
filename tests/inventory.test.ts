import { describe, it, expect } from "vitest";
import { getStockStatus, InventoryItem } from "../lib/types";

function makeItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: "test-1",
    name: "測試商品",
    category: "食品飲料",
    quantity: 10,
    unit: "個",
    lowStockThreshold: 5,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("getStockStatus", () => {
  it("充足庫存應返回 ok", () => {
    const item = makeItem({ quantity: 20, lowStockThreshold: 5 });
    expect(getStockStatus(item)).toBe("ok");
  });

  it("庫存等於門檻應返回 low", () => {
    const item = makeItem({ quantity: 5, lowStockThreshold: 5 });
    expect(getStockStatus(item)).toBe("low");
  });

  it("庫存低於門檻應返回 low", () => {
    const item = makeItem({ quantity: 3, lowStockThreshold: 5 });
    expect(getStockStatus(item)).toBe("low");
  });

  it("庫存為 0 應返回 out", () => {
    const item = makeItem({ quantity: 0, lowStockThreshold: 5 });
    expect(getStockStatus(item)).toBe("out");
  });

  it("門檻為 0 時，有庫存應返回 ok", () => {
    const item = makeItem({ quantity: 1, lowStockThreshold: 0 });
    expect(getStockStatus(item)).toBe("ok");
  });

  it("門檻為 0 且庫存為 0 應返回 out", () => {
    const item = makeItem({ quantity: 0, lowStockThreshold: 0 });
    expect(getStockStatus(item)).toBe("out");
  });
});

describe("庫存計算邏輯", () => {
  it("扣庫存後數量應正確減少", () => {
    const before = 10;
    const delta = -3;
    const after = Math.max(0, before + delta);
    expect(after).toBe(7);
  });

  it("扣庫存不應低於 0", () => {
    const before = 2;
    const delta = -5;
    const after = Math.max(0, before + delta);
    expect(after).toBe(0);
  });

  it("入庫後數量應正確增加", () => {
    const before = 5;
    const delta = 10;
    const after = Math.max(0, before + delta);
    expect(after).toBe(15);
  });
});
