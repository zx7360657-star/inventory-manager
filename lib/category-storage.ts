import AsyncStorage from "@react-native-async-storage/async-storage";
import { CATEGORIES_STORAGE_KEY } from "./types";

/**
 * 載入所有已使用過的分類
 */
export async function loadCategories(): Promise<string[]> {
  try {
    const json = await AsyncStorage.getItem(CATEGORIES_STORAGE_KEY);
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
}

/**
 * 儲存分類列表
 */
export async function saveCategories(categories: string[]): Promise<void> {
  await AsyncStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
}

/**
 * 新增分類（如果不存在則新增）
 */
export async function addCategory(category: string): Promise<void> {
  if (!category.trim()) return;
  const categories = await loadCategories();
  const trimmed = category.trim();
  if (!categories.includes(trimmed)) {
    categories.push(trimmed);
    await saveCategories(categories);
  }
}

/**
 * 刪除分類
 */
export async function deleteCategory(category: string): Promise<void> {
  const categories = await loadCategories();
  await saveCategories(categories.filter((c) => c !== category));
}
