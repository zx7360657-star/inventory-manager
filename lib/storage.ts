import AsyncStorage from "@react-native-async-storage/async-storage";
import { InventoryItem, HistoryRecord, ItemSpec } from "./types";

const ITEMS_KEY = "@inventory_items";
const HISTORY_KEY = "@inventory_history";

// ==================== 資料遷移 ====================

/**
 * 將舊格式的商品遷移到新的多規格格式
 * 舊格式: {id, name, category, quantity, unit, lowStockThreshold, ...}
 * 新格式: {id, name, category, specs: [{id, name, quantity, unit, lowStockThreshold}], ...}
 */
function migrateItem(item: any): InventoryItem {
  // 如果已經有 specs 陣列，表示已是新格式
  if (Array.isArray(item.specs)) {
    return item as InventoryItem;
  }

  // 舊格式遷移：將舊欄位轉換為預設規格
  const spec: ItemSpec = {
    id: "spec-1",
    name: "預設",
    quantity: item.quantity ?? 0,
    unit: item.unit ?? "",
    lowStockThreshold: item.lowStockThreshold ?? 0,
  };

  return {
    id: item.id,
    name: item.name,
    category: item.category,
    specs: [spec],
    notes: item.notes,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

// ==================== 商品操作 ====================

export async function loadItems(): Promise<InventoryItem[]> {
  try {
    const json = await AsyncStorage.getItem(ITEMS_KEY);
    if (!json) return [];
    const items = JSON.parse(json);
    // 遷移所有舊格式的商品
    const migrated = items.map(migrateItem);
    // 如果有任何商品被遷移，保存回去
    const needsMigration = items.some((item: any) => !Array.isArray(item.specs));
    if (needsMigration) {
      await saveItems(migrated);
    }
    return migrated;
  } catch {
    return [];
  }
}

export async function saveItems(items: InventoryItem[]): Promise<void> {
  await AsyncStorage.setItem(ITEMS_KEY, JSON.stringify(items));
}

export async function addItem(item: InventoryItem): Promise<void> {
  const items = await loadItems();
  items.push(item);
  await saveItems(items);
}

export async function updateItem(updated: InventoryItem): Promise<void> {
  const items = await loadItems();
  const idx = items.findIndex((i) => i.id === updated.id);
  if (idx !== -1) {
    items[idx] = updated;
    await saveItems(items);
  }
}

export async function deleteItem(id: string): Promise<void> {
  const items = await loadItems();
  await saveItems(items.filter((i) => i.id !== id));
}

// ==================== 操作紀錄 ====================

export async function loadHistory(): Promise<HistoryRecord[]> {
  try {
    const json = await AsyncStorage.getItem(HISTORY_KEY);
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
}

export async function saveHistory(records: HistoryRecord[]): Promise<void> {
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(records));
}

export async function addHistoryRecord(record: HistoryRecord): Promise<void> {
  const history = await loadHistory();
  // 最多保留 500 筆紀錄
  const updated = [record, ...history].slice(0, 500);
  await saveHistory(updated);
}

// ==================== 工具函式 ====================

export function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function nowISO(): string {
  return new Date().toISOString();
}
