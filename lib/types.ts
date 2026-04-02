// 商品規格（支援多規格商品）
export interface ItemSpec {
  id: string; // 規格幫助ID（例如「7尺」「8尺」）
  name: string; // 規格名稱
  quantity: number; // 該規格的庫存數量
  unit: string; // 該規格的單位
  lowStockThreshold: number; // 該規格的低庫存門檻
}

// 庫存商品型別
export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  specs: ItemSpec[]; // 支援多規格
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// 庫存操作類型
export type OperationType = "in" | "out" | "adjust";

// 庫存操作紀錄型別
export interface HistoryRecord {
  id: string;
  itemId: string;
  itemName: string;
  specId?: string; // 規格ID（如果是規格操作）
  specName?: string; // 規格名稱
  operationType: OperationType;
  quantityChange: number; // 正數為增加，負數為減少
  quantityBefore: number;
  quantityAfter: number;
  notes?: string;
  createdAt: string;
}

// 庫存狀態
export type StockStatus = "ok" | "low" | "out";

// 計算規格的庫存狀態
export function getSpecStockStatus(spec: ItemSpec): StockStatus {
  if (spec.quantity <= 0) return "out";
  if (spec.quantity <= spec.lowStockThreshold) return "low";
  return "ok";
}

// 計算商品整體的庫存狀態（不管是否有規格低庫存）
export function getItemStockStatus(item: InventoryItem): StockStatus {
  const specs = item.specs ?? [];
  if (specs.length === 0) return "ok";
  const hasOut = specs.some((s) => getSpecStockStatus(s) === "out");
  const hasLow = specs.some((s) => getSpecStockStatus(s) === "low");
  if (hasOut) return "out";
  if (hasLow) return "low";
  return "ok";
}

// 分類存儲 Key
export const CATEGORIES_STORAGE_KEY = "@inventory_categories";

// 單位存儲 Key
export const UNITS_STORAGE_KEY = "@inventory_units";

// ==================== 兼容工具函式 ====================

/**
 * 取得商品的總庫存數量（所有規格加總）
 */
export function getItemTotalQuantity(item: InventoryItem): number {
  const specs = item.specs ?? [];
  return specs.reduce((sum, spec) => sum + spec.quantity, 0);
}

/**
 * 取得商品的主要單位（第一個規格的單位，或 undefined）
 */
export function getItemPrimaryUnit(item: InventoryItem): string | undefined {
  const specs = item.specs ?? [];
  return specs[0]?.unit;
}

/**
 * 取得商品中低庫存的規格列表
 */
export function getItemLowStockSpecs(item: InventoryItem): ItemSpec[] {
  const specs = item.specs ?? [];
  return specs.filter((spec) => spec.quantity <= spec.lowStockThreshold && spec.lowStockThreshold > 0);
}

/**
 * 兼容舊 API：getStockStatus 現在等同於 getItemStockStatus
 */
export function getStockStatus(item: InventoryItem): StockStatus {
  return getItemStockStatus(item);
}
