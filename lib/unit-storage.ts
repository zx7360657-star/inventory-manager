import AsyncStorage from "@react-native-async-storage/async-storage";
import { UNITS_STORAGE_KEY } from "./types";

/**
 * 載入所有已使用過的單位
 */
export async function loadUnits(): Promise<string[]> {
  try {
    const json = await AsyncStorage.getItem(UNITS_STORAGE_KEY);
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
}

/**
 * 儲存單位列表
 */
export async function saveUnits(units: string[]): Promise<void> {
  await AsyncStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(units));
}

/**
 * 新增單位（如果不存在則新增）
 */
export async function addUnit(unit: string): Promise<void> {
  if (!unit.trim()) return;
  const units = await loadUnits();
  const trimmed = unit.trim();
  if (!units.includes(trimmed)) {
    units.push(trimmed);
    await saveUnits(units);
  }
}

/**
 * 刪除單位
 */
export async function deleteUnit(unit: string): Promise<void> {
  const units = await loadUnits();
  await saveUnits(units.filter((u) => u !== unit));
}
