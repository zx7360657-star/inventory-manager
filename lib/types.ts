// 庫存商品型別
export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  lowStockThreshold: number;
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
  operationType: OperationType;
  quantityChange: number; // 正數為增加，負數為減少
  quantityBefore: number;
  quantityAfter: number;
  notes?: string;
  createdAt: string;
}

// 庫存狀態
export type StockStatus = "ok" | "low" | "out";

// 計算庫存狀態
export function getStockStatus(item: InventoryItem): StockStatus {
  if (item.quantity <= 0) return "out";
  if (item.quantity <= item.lowStockThreshold) return "low";
  return "ok";
}

// 預設分類列表
export const DEFAULT_CATEGORIES = [
  "食品飲料",
  "清潔用品",
  "辦公用品",
  "電子產品",
  "服飾配件",
  "醫療保健",
  "其他",
];

// 預設單位列表
export const DEFAULT_UNITS = ["個", "箱", "瓶", "包", "公斤", "公升", "件", "組"];
