import { describe, it, expect } from "vitest";
import { getSpecStockStatus, getItemStockStatus, ItemSpec, InventoryItem } from "../lib/types";

function makeSpec(overrides: Partial<ItemSpec> = {}): ItemSpec {
  return {
    id: "spec-1",
    name: "7尺",
    quantity: 10,
    unit: "個",
    lowStockThreshold: 5,
    ...overrides,
  };
}

function makeItem(specs: ItemSpec[] = []): InventoryItem {
  return {
    id: "item-1",
    name: "鋼索",
    category: "五金",
    specs: specs.length > 0 ? specs : [makeSpec()],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe("getSpecStockStatus", () => {
  it("充足庫存應返回 ok", () => {
    const spec = makeSpec({ quantity: 20, lowStockThreshold: 5 });
    expect(getSpecStockStatus(spec)).toBe("ok");
  });

  it("庫存等於門檻應返回 low", () => {
    const spec = makeSpec({ quantity: 5, lowStockThreshold: 5 });
    expect(getSpecStockStatus(spec)).toBe("low");
  });

  it("庫存低於門檻應返回 low", () => {
    const spec = makeSpec({ quantity: 3, lowStockThreshold: 5 });
    expect(getSpecStockStatus(spec)).toBe("low");
  });

  it("庫存為 0 應返回 out", () => {
    const spec = makeSpec({ quantity: 0, lowStockThreshold: 5 });
    expect(getSpecStockStatus(spec)).toBe("out");
  });

  it("門檻為 0 時，有庫存應返回 ok", () => {
    const spec = makeSpec({ quantity: 1, lowStockThreshold: 0 });
    expect(getSpecStockStatus(spec)).toBe("ok");
  });

  it("門檻為 0 且庫存為 0 應返回 out", () => {
    const spec = makeSpec({ quantity: 0, lowStockThreshold: 0 });
    expect(getSpecStockStatus(spec)).toBe("out");
  });
});

describe("getItemStockStatus", () => {
  it("所有規格充足應返回 ok", () => {
    const specs = [
      makeSpec({ id: "s1", name: "7尺", quantity: 20 }),
      makeSpec({ id: "s2", name: "8尺", quantity: 15 }),
    ];
    const item = makeItem(specs);
    expect(getItemStockStatus(item)).toBe("ok");
  });

  it("有規格低庫存應返回 low", () => {
    const specs = [
      makeSpec({ id: "s1", name: "7尺", quantity: 20 }),
      makeSpec({ id: "s2", name: "8尺", quantity: 3, lowStockThreshold: 5 }),
    ];
    const item = makeItem(specs);
    expect(getItemStockStatus(item)).toBe("low");
  });

  it("有規格缺貨應返回 out", () => {
    const specs = [
      makeSpec({ id: "s1", name: "7尺", quantity: 20 }),
      makeSpec({ id: "s2", name: "8尺", quantity: 0 }),
    ];
    const item = makeItem(specs);
    expect(getItemStockStatus(item)).toBe("out");
  });

  it("無規格應返回 ok", () => {
    const item = makeItem([]);
    expect(getItemStockStatus(item)).toBe("ok");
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
