import React, { useState, useCallback, useEffect } from "react";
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
  FlatList,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useInventory } from "@/lib/inventory-context";
import { useColors } from "@/hooks/use-colors";
import { ItemSpec } from "@/lib/types";
import { loadCategories, addCategory } from "@/lib/category-storage";
import { loadUnits, addUnit } from "@/lib/unit-storage";
import { generateId } from "@/lib/storage";

export default function ItemFormScreen() {
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const router = useRouter();
  const colors = useColors();
  const { state, addItem, updateItem } = useInventory();

  const existingItem = editId ? state.items.find((i) => i.id === editId) : undefined;
  const isEdit = !!existingItem;

  const [name, setName] = useState(existingItem?.name ?? "");
  const [category, setCategory] = useState(existingItem?.category ?? "");
  const [specs, setSpecs] = useState<ItemSpec[]>(
    existingItem?.specs ?? [
      {
        id: "spec-1",
        name: "",
        quantity: 0,
        unit: "",
        lowStockThreshold: 0,
      },
    ]
  );
  const [notes, setNotes] = useState(existingItem?.notes ?? "");
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [savedCategories, setSavedCategories] = useState<string[]>([]);
  const [savedUnits, setSavedUnits] = useState<string[]>([]);
  const [editingSpecIndex, setEditingSpecIndex] = useState<number | null>(null);

  // 載入已保存的分類與單位
  useEffect(() => {
    Promise.all([loadCategories(), loadUnits()]).then(([cats, units]) => {
      setSavedCategories(cats);
      setSavedUnits(units);
    });
  }, []);

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      Alert.alert("錯誤", "請輸入商品名稱");
      return;
    }
    if (!category.trim()) {
      Alert.alert("錯誤", "請輸入分類");
      return;
    }
    if (specs.length === 0 || specs.some((s) => !s.name.trim() || !s.unit.trim())) {
      Alert.alert("錯誤", "請填入所有規格的名稱與單位");
      return;
    }

    // 保存分類與單位
    await addCategory(category.trim());
    for (const spec of specs) {
      await addUnit(spec.unit.trim());
    }

    const data = {
      name: name.trim(),
      category: category.trim(),
      specs: specs.map((s) => ({
        ...s,
        name: s.name.trim(),
        unit: s.unit.trim(),
        quantity: Math.max(0, parseInt(s.quantity.toString(), 10) || 0),
        lowStockThreshold: Math.max(0, parseInt(s.lowStockThreshold.toString(), 10) || 0),
      })),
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
  }, [name, category, specs, notes, isEdit, existingItem, addItem, updateItem, router]);

  const addSpec = () => {
    setSpecs([
      ...specs,
      {
        id: generateId(),
        name: "",
        quantity: 0,
        unit: "",
        lowStockThreshold: 0,
      },
    ]);
  };

  const removeSpec = (index: number) => {
    if (specs.length > 1) {
      setSpecs(specs.filter((_, i) => i !== index));
    }
  };

  const updateSpec = (index: number, field: keyof ItemSpec, value: any) => {
    const updated = [...specs];
    updated[index] = { ...updated[index], [field]: value };
    setSpecs(updated);
  };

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
              placeholder="例如：鋼索、螺絲、油漆"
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
              <Text style={[styles.pickerValue, { color: category ? colors.foreground : colors.muted }]}>
                {category || "選擇或輸入分類"}
              </Text>
              <IconSymbol
                name={showCategoryPicker ? "xmark" : "chevron.right"}
                size={16}
                color={colors.muted}
              />
            </Pressable>
            {showCategoryPicker && (
              <View style={styles.pickerOptions}>
                {savedCategories.length > 0 && (
                  <>
                    <Text style={[styles.pickerSectionTitle, { color: colors.muted }]}>
                      已使用的分類
                    </Text>
                    {savedCategories.map((cat) => (
                      <Pressable
                        key={cat}
                        style={[
                          styles.pickerOption,
                          category === cat && { backgroundColor: colors.primary + "18" },
                        ]}
                        onPress={() => {
                          setCategory(cat);
                          setShowCategoryPicker(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.pickerOptionText,
                            { color: category === cat ? colors.primary : colors.foreground },
                          ]}
                        >
                          {cat}
                        </Text>
                        {category === cat && (
                          <IconSymbol name="checkmark" size={16} color={colors.primary} />
                        )}
                      </Pressable>
                    ))}
                  </>
                )}
                <Text style={[styles.pickerSectionTitle, { color: colors.muted, marginTop: savedCategories.length > 0 ? 8 : 0 }]}>
                  新增分類
                </Text>
                <TextInput
                  style={[
                    styles.customInput,
                    { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
                  ]}
                  value={category}
                  onChangeText={setCategory}
                  placeholder="輸入新分類"
                  placeholderTextColor={colors.muted}
                  returnKeyType="done"
                  autoFocus={savedCategories.length === 0}
                />
              </View>
            )}
          </View>

          {/* 規格列表 */}
          <View style={styles.specsSection}>
            <View style={styles.specsSectionHeader}>
              <Text style={[styles.sectionLabel, { color: colors.muted }]}>規格 *</Text>
              <TouchableOpacity onPress={addSpec}>
                <View style={[styles.addSpecBtn, { backgroundColor: colors.primary + "18" }]}>
                  <IconSymbol name="plus" size={14} color={colors.primary} />
                  <Text style={[styles.addSpecBtnText, { color: colors.primary }]}>新增規格</Text>
                </View>
              </TouchableOpacity>
            </View>

            {specs.map((spec, idx) => (
              <View key={spec.id} style={[styles.specCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.specHeader}>
                  <Text style={[styles.specIndex, { color: colors.muted }]}>規格 {idx + 1}</Text>
                  {specs.length > 1 && (
                    <Pressable onPress={() => removeSpec(idx)}>
                      <IconSymbol name="trash" size={16} color={colors.error} />
                    </Pressable>
                  )}
                </View>

                {/* 規格名稱 */}
                <View style={styles.specField}>
                  <Text style={[styles.specFieldLabel, { color: colors.muted }]}>規格名稱</Text>
                  <TextInput
                    style={[styles.specInput, { color: colors.foreground, borderColor: colors.border }]}
                    value={spec.name}
                    onChangeText={(val) => updateSpec(idx, "name", val)}
                    placeholder="例如：7尺、8尺、紅色"
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                  />
                </View>

                {/* 數量 */}
                <View style={styles.specField}>
                  <Text style={[styles.specFieldLabel, { color: colors.muted }]}>數量</Text>
                  <TextInput
                    style={[styles.specInput, { color: colors.foreground, borderColor: colors.border }]}
                    value={spec.quantity.toString()}
                    onChangeText={(val) => updateSpec(idx, "quantity", parseInt(val, 10) || 0)}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                  />
                </View>

                {/* 單位 */}
                <View style={styles.specField}>
                  <Text style={[styles.specFieldLabel, { color: colors.muted }]}>單位</Text>
                  <View style={styles.unitInputRow}>
                    <TextInput
                      style={[styles.specInput, { color: colors.foreground, borderColor: colors.border, flex: 1 }]}
                      value={spec.unit}
                      onChangeText={(val) => updateSpec(idx, "unit", val)}
                      placeholder="例如：個、箱、尺"
                      placeholderTextColor={colors.muted}
                      returnKeyType="done"
                    />
                    {savedUnits.length > 0 && (
                      <TouchableOpacity
                        style={[styles.unitDropdownBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                        onPress={() => setEditingSpecIndex(editingSpecIndex === idx ? null : idx)}
                      >
                        <IconSymbol name="chevron.down" size={14} color={colors.muted} />
                      </TouchableOpacity>
                    )}
                  </View>
                  {editingSpecIndex === idx && savedUnits.length > 0 && (
                    <View style={[styles.unitDropdown, { backgroundColor: colors.background, borderColor: colors.border }]}>
                      {savedUnits.map((unit) => (
                        <Pressable
                          key={unit}
                          style={[styles.unitOption, { borderBottomColor: colors.border }]}
                          onPress={() => {
                            updateSpec(idx, "unit", unit);
                            setEditingSpecIndex(null);
                          }}
                        >
                          <Text style={[styles.unitOptionText, { color: colors.foreground }]}>
                            {unit}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>

                {/* 低庫存門檻 */}
                <View style={styles.specField}>
                  <Text style={[styles.specFieldLabel, { color: colors.muted }]}>低庫存門檻</Text>
                  <TextInput
                    style={[styles.specInput, { color: colors.foreground, borderColor: colors.border }]}
                    value={spec.lowStockThreshold.toString()}
                    onChangeText={(val) => updateSpec(idx, "lowStockThreshold", parseInt(val, 10) || 0)}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                  />
                </View>
              </View>
            ))}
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
  pickerSectionTitle: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  specsSection: {
    gap: 12,
  },
  specsSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 0,
  },
  addSpecBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addSpecBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
  specCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  specHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  specIndex: {
    fontSize: 13,
    fontWeight: "600",
  },
  specField: {
    gap: 4,
  },
  specFieldLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  specInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  },
  unitInputRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  unitDropdownBtn: {
    width: 36,
    height: 36,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  unitDropdown: {
    borderWidth: 1,
    borderRadius: 8,
    marginTop: 4,
    maxHeight: 150,
  },
  unitOption: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
  },
  unitOptionText: {
    fontSize: 14,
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
