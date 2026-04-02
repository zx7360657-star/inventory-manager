import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useInventory } from "@/lib/inventory-context";
import { useColors } from "@/hooks/use-colors";
import { DEFAULT_CATEGORIES, DEFAULT_UNITS } from "@/lib/types";

export default function ItemFormScreen() {
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const router = useRouter();
  const colors = useColors();
  const { state, addItem, updateItem } = useInventory();

  const existingItem = editId ? state.items.find((i) => i.id === editId) : undefined;
  const isEdit = !!existingItem;

  const [name, setName] = useState(existingItem?.name ?? "");
  const [category, setCategory] = useState(existingItem?.category ?? DEFAULT_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [quantity, setQuantity] = useState(existingItem?.quantity.toString() ?? "0");
  const [unit, setUnit] = useState(existingItem?.unit ?? DEFAULT_UNITS[0]);
  const [customUnit, setCustomUnit] = useState("");
  const [threshold, setThreshold] = useState(existingItem?.lowStockThreshold.toString() ?? "5");
  const [notes, setNotes] = useState(existingItem?.notes ?? "");
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showUnitPicker, setShowUnitPicker] = useState(false);

  const finalCategory = category === "__custom__" ? customCategory : category;
  const finalUnit = unit === "__custom__" ? customUnit : unit;

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      Alert.alert("錯誤", "請輸入商品名稱");
      return;
    }
    if (!finalCategory.trim()) {
      Alert.alert("錯誤", "請選擇或輸入分類");
      return;
    }
    if (!finalUnit.trim()) {
      Alert.alert("錯誤", "請選擇或輸入單位");
      return;
    }
    const qty = parseInt(quantity, 10);
    const thr = parseInt(threshold, 10);
    if (isNaN(qty) || qty < 0) {
      Alert.alert("錯誤", "請輸入有效的數量");
      return;
    }

    const data = {
      name: name.trim(),
      category: finalCategory.trim(),
      quantity: qty,
      unit: finalUnit.trim(),
      lowStockThreshold: isNaN(thr) || thr < 0 ? 0 : thr,
      notes: notes.trim() || undefined,
    };

    if (isEdit && existingItem) {
      await updateItem({ ...existingItem, ...data });
    } else {
      await addItem(data);
    }

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    router.back();
  }, [name, finalCategory, finalUnit, quantity, threshold, notes, isEdit, existingItem, addItem, updateItem, router]);

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 頂部導航 */}
      <View style={[styles.navbar, { borderBottomColor: colors.border }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <IconSymbol name="chevron.left" size={22} color={colors.primary} />
          <Text style={[styles.backText, { color: colors.primary }]}>取消</Text>
        </Pressable>
        <Text style={[styles.navTitle, { color: colors.foreground }]}>
          {isEdit ? "編輯商品" : "新增商品"}
        </Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={[styles.saveBtnText, { color: colors.primary }]}>儲存</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* 商品名稱 */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>商品名稱 *</Text>
            <TextInput
              style={[styles.textInput, { color: colors.foreground }]}
              value={name}
              onChangeText={setName}
              placeholder="輸入商品名稱"
              placeholderTextColor={colors.muted}
              returnKeyType="done"
            />
          </View>

          {/* 分類 */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>分類 *</Text>
            <Pressable
              style={styles.pickerRow}
              onPress={() => setShowCategoryPicker(!showCategoryPicker)}
            >
              <Text style={[styles.pickerValue, { color: colors.foreground }]}>
                {category === "__custom__" ? (customCategory || "自訂分類") : category}
              </Text>
              <IconSymbol
                name={showCategoryPicker ? "xmark" : "chevron.right"}
                size={16}
                color={colors.muted}
              />
            </Pressable>
            {showCategoryPicker && (
              <View style={styles.pickerOptions}>
                {[...DEFAULT_CATEGORIES, "__custom__"].map((cat) => (
                  <Pressable
                    key={cat}
                    style={[
                      styles.pickerOption,
                      category === cat && { backgroundColor: colors.primary + "18" },
                    ]}
                    onPress={() => {
                      setCategory(cat);
                      if (cat !== "__custom__") setShowCategoryPicker(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.pickerOptionText,
                        { color: category === cat ? colors.primary : colors.foreground },
                      ]}
                    >
                      {cat === "__custom__" ? "自訂..." : cat}
                    </Text>
                    {category === cat && (
                      <IconSymbol name="checkmark" size={16} color={colors.primary} />
                    )}
                  </Pressable>
                ))}
                {category === "__custom__" && (
                  <TextInput
                    style={[
                      styles.customInput,
                      { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
                    ]}
                    value={customCategory}
                    onChangeText={setCustomCategory}
                    placeholder="輸入自訂分類"
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                    autoFocus
                  />
                )}
              </View>
            )}
          </View>

          {/* 數量與單位 */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>數量與單位</Text>
            <View style={styles.quantityRow}>
              <TextInput
                style={[styles.quantityInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="numeric"
                returnKeyType="done"
                placeholder="0"
                placeholderTextColor={colors.muted}
              />
              <Pressable
                style={[styles.unitSelector, { backgroundColor: colors.background, borderColor: colors.border }]}
                onPress={() => setShowUnitPicker(!showUnitPicker)}
              >
                <Text style={[styles.unitText, { color: colors.foreground }]}>
                  {unit === "__custom__" ? (customUnit || "自訂") : unit}
                </Text>
                <IconSymbol name="chevron.right" size={14} color={colors.muted} />
              </Pressable>
            </View>
            {showUnitPicker && (
              <View style={styles.unitOptions}>
                {[...DEFAULT_UNITS, "__custom__"].map((u) => (
                  <Pressable
                    key={u}
                    style={[
                      styles.unitOption,
                      { borderColor: colors.border },
                      unit === u && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                    onPress={() => {
                      setUnit(u);
                      if (u !== "__custom__") setShowUnitPicker(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.unitOptionText,
                        { color: unit === u ? "#fff" : colors.foreground },
                      ]}
                    >
                      {u === "__custom__" ? "自訂" : u}
                    </Text>
                  </Pressable>
                ))}
                {unit === "__custom__" && (
                  <TextInput
                    style={[
                      styles.customInput,
                      { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
                    ]}
                    value={customUnit}
                    onChangeText={setCustomUnit}
                    placeholder="輸入自訂單位"
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                    autoFocus
                  />
                )}
              </View>
            )}
          </View>

          {/* 低庫存門檻 */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>低庫存警報門檻</Text>
            <View style={styles.thresholdRow}>
              <TextInput
                style={[styles.textInput, { color: colors.foreground, flex: 1 }]}
                value={threshold}
                onChangeText={setThreshold}
                keyboardType="numeric"
                returnKeyType="done"
                placeholder="0（設為 0 表示不啟用）"
                placeholderTextColor={colors.muted}
              />
              <Text style={[styles.thresholdUnit, { color: colors.muted }]}>{finalUnit || "個"}</Text>
            </View>
            <Text style={[styles.hint, { color: colors.muted }]}>
              當庫存數量低於或等於此數值時，系統將顯示低庫存警報
            </Text>
          </View>

          {/* 備註 */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>備註（選填）</Text>
            <TextInput
              style={[styles.textArea, { color: colors.foreground }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="輸入備註說明..."
              placeholderTextColor={colors.muted}
              multiline
              numberOfLines={3}
              returnKeyType="done"
            />
          </View>

          {/* 儲存按鈕 */}
          <TouchableOpacity
            style={[styles.saveFullBtn, { backgroundColor: colors.primary }]}
            onPress={handleSave}
          >
            <Text style={styles.saveFullBtnText}>{isEdit ? "儲存變更" : "新增商品"}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  navbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    minWidth: 60,
  },
  backText: {
    fontSize: 16,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  saveBtn: {
    minWidth: 60,
    alignItems: "flex-end",
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: "600",
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  section: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  textInput: {
    fontSize: 16,
    paddingVertical: 4,
  },
  textArea: {
    fontSize: 15,
    lineHeight: 22,
    minHeight: 72,
    textAlignVertical: "top",
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  pickerValue: {
    fontSize: 16,
  },
  pickerOptions: {
    gap: 2,
    marginTop: 4,
  },
  pickerOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  pickerOptionText: {
    fontSize: 15,
  },
  customInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    marginTop: 4,
  },
  quantityRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  quantityInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 20,
    fontWeight: "600",
    textAlign: "center",
  },
  unitSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    minWidth: 80,
  },
  unitText: {
    fontSize: 15,
    fontWeight: "500",
  },
  unitOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  unitOption: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  unitOptionText: {
    fontSize: 13,
    fontWeight: "500",
  },
  thresholdRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  thresholdUnit: {
    fontSize: 14,
  },
  hint: {
    fontSize: 12,
    lineHeight: 16,
  },
  saveFullBtn: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 8,
  },
  saveFullBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});
