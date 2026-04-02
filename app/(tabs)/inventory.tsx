import React, { useState, useMemo, useCallback, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  TextInput,
  Alert,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useInventory } from "@/lib/inventory-context";
import { useColors } from "@/hooks/use-colors";
import { InventoryItem, ItemSpec, getSpecStockStatus, OperationType } from "@/lib/types";
import { loadCategories } from "@/lib/category-storage";

// ==================== 規格卡片 ====================
function SpecCard({
  item,
  spec,
  onPress,
  onAdjust,
}: {
  item: InventoryItem;
  spec: ItemSpec;
  onPress: () => void;
  onAdjust: () => void;
}) {
  const colors = useColors();
  const status = getSpecStockStatus(spec);
  const statusColor =
    status === "out" ? colors.error : status === "low" ? colors.warning : colors.success;
  const statusLabel = status === "out" ? "缺貨" : status === "low" ? "低庫存" : "充足";

  return (
    <Pressable
      style={({ pressed }) => [
        styles.specCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      onPress={onPress}
    >
      <View style={styles.specCardContent}>
        <View style={styles.specCardHeader}>
          <Text style={[styles.specName, { color: colors.foreground }]}>{spec.name}</Text>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + "18" }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
        </View>
        <View style={styles.specCardInfo}>
          <Text style={[styles.specQuantity, { color: colors.foreground }]}>
            {spec.quantity} {spec.unit}
          </Text>
          {spec.lowStockThreshold > 0 && (
            <Text style={[styles.specThreshold, { color: colors.muted }]}>
              門檻 {spec.lowStockThreshold}
            </Text>
          )}
        </View>
      </View>
      <TouchableOpacity
        style={[styles.adjustBtn, { backgroundColor: colors.primary + "18" }]}
        onPress={onAdjust}
      >
        <IconSymbol name="pencil" size={18} color={colors.primary} />
      </TouchableOpacity>
    </Pressable>
  );
}

// ==================== 調整 Modal ====================
function AdjustModal({
  visible,
  spec,
  onClose,
  onAdjust,
}: {
  visible: boolean;
  spec: ItemSpec | null;
  onClose: () => void;
  onAdjust: (delta: number, notes: string, type: OperationType) => Promise<void>;
}) {
  const colors = useColors();
  const [delta, setDelta] = useState("1");
  const [notes, setNotes] = useState("");
  const [type, setType] = useState<OperationType>("out");
  const [loading, setLoading] = useState(false);

  if (!spec) return null;

  const handleAdjust = useCallback(async () => {
    const d = parseInt(delta, 10);
    if (isNaN(d) || d === 0) {
      Alert.alert("錯誤", "請輸入有效的數量");
      return;
    }
    if (type === "out" && spec.quantity < d) {
      Alert.alert("錯誤", `庫存不足，目前庫存 ${spec.quantity} ${spec.unit}`);
      return;
    }
    setLoading(true);
    try {
      await onAdjust(type === "out" ? -d : d, notes, type);
      setDelta("1");
      setNotes("");
      onClose();
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err) {
      Alert.alert("錯誤", "操作失敗");
    } finally {
      setLoading(false);
    }
  }, [delta, notes, type, spec, onAdjust, onClose]);

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={[styles.modalOverlay, { backgroundColor: "rgba(0,0,0,0.5)" }]}>
        <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              調整庫存 - {spec.name}
            </Text>
            <Pressable onPress={onClose}>
              <IconSymbol name="xmark" size={20} color={colors.muted} />
            </Pressable>
          </View>

          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <View style={styles.modalBody}>
              <Text style={[styles.modalLabel, { color: colors.muted }]}>目前庫存</Text>
              <Text style={[styles.modalValue, { color: colors.foreground }]}>
                {spec.quantity} {spec.unit}
              </Text>

              <View style={styles.typeButtons}>
                {(["in", "out", "adjust"] as OperationType[]).map((t) => (
                  <Pressable
                    key={t}
                    style={[
                      styles.typeBtn,
                      {
                        backgroundColor: type === t ? colors.primary : colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => setType(t)}
                  >
                    <Text
                      style={[
                        styles.typeBtnText,
                        { color: type === t ? "#fff" : colors.foreground },
                      ]}
                    >
                      {t === "in" ? "入庫" : t === "out" ? "出庫" : "調整"}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <TextInput
                style={[
                  styles.modalInput,
                  { color: colors.foreground, borderColor: colors.border },
                ]}
                value={delta}
                onChangeText={setDelta}
                keyboardType="numeric"
                placeholder="輸入數量"
                placeholderTextColor={colors.muted}
                returnKeyType="done"
              />

              <TextInput
                style={[
                  styles.modalTextArea,
                  { color: colors.foreground, borderColor: colors.border },
                ]}
                value={notes}
                onChangeText={setNotes}
                placeholder="備註（選填）"
                placeholderTextColor={colors.muted}
                multiline
                numberOfLines={2}
                returnKeyType="done"
              />

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={onClose}
                >
                  <Text style={[styles.modalBtnText, { color: colors.foreground }]}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: colors.primary }]}
                  onPress={handleAdjust}
                  disabled={loading}
                >
                  <Text style={[styles.modalBtnText, { color: "#fff" }]}>
                    {loading ? "處理中..." : "確認"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </View>
    </Modal>
  );
}

// ==================== 主畫面 ====================
export default function InventoryScreen() {
  const colors = useColors();
  const router = useRouter();
  const { state, deleteItem, adjustSpecQuantity } = useInventory();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [savedCategories, setSavedCategories] = useState<string[]>([]);
  const [adjustSpec, setAdjustSpec] = useState<{ itemId: string; spec: ItemSpec } | null>(null);

  // 載入已保存的分類
  useEffect(() => {
    loadCategories().then(setSavedCategories);
  }, []);

  // 合併已保存的分類與商品中使用的分類
  const categories = useMemo(() => {
    const fromItems = new Set(state.items.map((i) => i.category));
    const merged = new Set([...savedCategories, ...fromItems]);
    return Array.from(merged).sort();
  }, [state.items, savedCategories]);

  // 過濾商品
  const filteredItems = useMemo(() => {
    return state.items.filter((item) => {
      const matchSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.specs.some((s) => s.name.toLowerCase().includes(search.toLowerCase()));
      const matchCategory = !selectedCategory || item.category === selectedCategory;
      return matchSearch && matchCategory;
    });
  }, [state.items, search, selectedCategory]);

  const handleAdjust = useCallback(
    async (delta: number, notes: string, type: OperationType) => {
      if (!adjustSpec) return;
      await adjustSpecQuantity(adjustSpec.itemId, adjustSpec.spec.id, delta, type, notes);
      setAdjustSpec(null);
    },
    [adjustSpec, adjustSpecQuantity]
  );

  type ListItem =
    | { type: "header"; item: InventoryItem; key: string }
    | { type: "spec"; itemId: string; spec: ItemSpec; key: string };

  const flatData: ListItem[] = useMemo(() => {
    const items: ListItem[] = [];
    for (const item of filteredItems) {
      items.push({ type: "header", item, key: `h_${item.id}` });
      for (const spec of item.specs) {
        items.push({ type: "spec", itemId: item.id, spec, key: `s_${item.id}_${spec.id}` });
      }
    }
    return items;
  }, [filteredItems]);

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 標題列 */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>庫存管理</Text>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push("/item/form")}
        >
          <IconSymbol name="plus" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* 搜尋欄 */}
      <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <IconSymbol name="magnifyingglass" size={16} color={colors.muted} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          value={search}
          onChangeText={setSearch}
          placeholder="搜尋商品或規格..."
          placeholderTextColor={colors.muted}
          returnKeyType="done"
        />
        {search && (
          <Pressable onPress={() => setSearch("")}>
            <IconSymbol name="xmark.circle.fill" size={16} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {/* 分類篩選 */}
      <View style={styles.filterRow}>
        <Pressable
          style={[
            styles.filterChip,
            {
              backgroundColor: !selectedCategory ? colors.primary : colors.surface,
              borderColor: !selectedCategory ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setSelectedCategory(null)}
        >
          <Text
            style={[
              styles.filterText,
              { color: !selectedCategory ? "#fff" : colors.muted },
            ]}
          >
            全部
          </Text>
        </Pressable>
        {categories.map((cat) => (
          <Pressable
            key={cat}
            style={[
              styles.filterChip,
              {
                backgroundColor: selectedCategory === cat ? colors.primary : colors.surface,
                borderColor: selectedCategory === cat ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setSelectedCategory(cat)}
          >
            <Text
              style={[
                styles.filterText,
                { color: selectedCategory === cat ? "#fff" : colors.muted },
              ]}
            >
              {cat}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* 商品列表 */}
      {state.isLoading ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: colors.muted }]}>載入中...</Text>
        </View>
      ) : flatData.length === 0 ? (
        <View style={styles.empty}>
          <IconSymbol name="cube.box.fill" size={56} color={colors.border} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>尚無商品</Text>
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            {state.items.length === 0 ? "點擊下方按鈕新增商品" : "沒有符合條件的商品"}
          </Text>
          {state.items.length === 0 && (
            <TouchableOpacity
              style={[styles.emptyAddBtn, { backgroundColor: colors.primary }]}
              onPress={() => router.push("/item/form")}
            >
              <Text style={styles.emptyAddBtnText}>新增商品</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={flatData}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: listItem }) => {
            if (listItem.type === "header") {
              const item = listItem.item;
              return (
                <View style={styles.itemHeader}>
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() =>
                      router.push({ pathname: "/item/[id]", params: { id: item.id } })
                    }
                  >
                    <Text style={[styles.itemName, { color: colors.foreground }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.itemCategory, { color: colors.muted }]}>
                      {item.category} · {item.specs.length} 規格
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      Alert.alert("刪除商品", `確定要刪除「${item.name}」嗎？`, [
                        { text: "取消", style: "cancel" },
                        {
                          text: "刪除",
                          style: "destructive",
                          onPress: () => deleteItem(item.id),
                        },
                      ]);
                    }}
                  >
                    <IconSymbol name="trash" size={18} color={colors.error} />
                  </Pressable>
                </View>
              );
            }

            const { itemId, spec } = listItem;
            return (
              <SpecCard
                item={state.items.find((i) => i.id === itemId)!}
                spec={spec}
                onPress={() =>
                  router.push({ pathname: "/item/[id]", params: { id: itemId } })
                }
                onAdjust={() => setAdjustSpec({ itemId, spec })}
              />
            );
          }}
        />
      )}

      {/* 調整 Modal */}
      <AdjustModal
        visible={!!adjustSpec}
        spec={adjustSpec?.spec ?? null}
        onClose={() => setAdjustSpec(null)}
        onAdjust={handleAdjust}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 4,
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 13,
    fontWeight: "500",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 2,
  },
  itemHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 8,
  },
  itemName: {
    fontSize: 16,
    fontWeight: "700",
  },
  itemCategory: {
    fontSize: 12,
    marginTop: 2,
  },
  specCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 6,
  },
  specCardContent: {
    flex: 1,
    gap: 6,
  },
  specCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  specName: {
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  specCardInfo: {
    gap: 2,
  },
  specQuantity: {
    fontSize: 15,
    fontWeight: "700",
  },
  specThreshold: {
    fontSize: 11,
  },
  adjustBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 8,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  emptyAddBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 8,
  },
  emptyAddBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  modalBody: {
    padding: 16,
    gap: 12,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  modalValue: {
    fontSize: 20,
    fontWeight: "700",
  },
  typeButtons: {
    flexDirection: "row",
    gap: 8,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
  },
  typeBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  modalTextArea: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 50,
    textAlignVertical: "top",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 10,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
  },
  modalBtnText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
