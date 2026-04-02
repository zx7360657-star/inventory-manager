import React, { useState, useEffect } from "react";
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

// ==================== 商品卡片（含規格下拉選單） ====================
function ItemCard({
  item,
  onDelete,
  onAdjustSpec,
}: {
  item: InventoryItem;
  onDelete: () => void;
  onAdjustSpec: (spec: ItemSpec) => void;
}) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  const totalQty = item.specs.reduce((sum, s) => sum + s.quantity, 0);

  const router = useRouter();

  return (
    <View style={[styles.itemContainer, { backgroundColor: colors.surface }]}>
      {/* 商品頭部 */}
      <Pressable
        style={({ pressed }) => [
          styles.itemHeader,
          { opacity: pressed ? 0.85 : 1 },
        ]}
        onPress={() => router.push({ pathname: "/item/[id]", params: { id: item.id } })}
      >
        <View style={styles.itemHeaderLeft}>
          <View style={styles.itemIcon}>
            <IconSymbol name="cube.box.fill" size={20} color={colors.primary} />
          </View>
          <View style={styles.itemInfo}>
            <Text style={[styles.itemName, { color: colors.foreground }]}>
              {item.name}
            </Text>
            <Text style={[styles.itemCategory, { color: colors.muted }]}>
              {item.category}
            </Text>
          </View>
        </View>
        <View style={styles.itemHeaderRight}>
          <View style={styles.totalQty}>
            <Text style={[styles.totalQtyText, { color: colors.foreground }]}>
              {totalQty}
            </Text>
          </View>
          <IconSymbol
            name={expanded ? "chevron.up" : "chevron.down"}
            size={18}
            color={colors.muted}
          />
        </View>
      </Pressable>

      {/* 規格下拉選單 */}
      {expanded && (
        <View style={[styles.specsList, { borderTopColor: colors.border }]}>
          {item.specs.map((spec) => {
            const status = getSpecStockStatus(spec);
            const statusColor =
              status === "out" ? colors.error : status === "low" ? colors.warning : colors.success;
            const statusLabel = status === "out" ? "缺貨" : status === "low" ? "低庫存" : "充足";

            return (
              <View
                key={spec.id}
                style={[styles.specItem, { borderBottomColor: colors.border }]}
              >
                <View style={styles.specItemLeft}>
                  <Text style={[styles.specItemName, { color: colors.foreground }]}>
                    {spec.name}
                  </Text>
                  <View style={styles.specItemMeta}>
                    <Text style={[styles.specItemQty, { color: statusColor }]}>
                      {spec.quantity} {spec.unit}
                    </Text>
                    {spec.lowStockThreshold > 0 && (
                      <Text style={[styles.specItemThreshold, { color: colors.muted }]}>
                        • 門檻 {spec.lowStockThreshold}
                      </Text>
                    )}
                  </View>
                </View>
                <View style={styles.specItemRight}>
                  <View style={[styles.statusBadge, { backgroundColor: statusColor + "18" }]}>
                    <Text style={[styles.statusText, { color: statusColor }]}>
                      {statusLabel}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.adjustBtn, { backgroundColor: colors.primary + "18" }]}
                    onPress={(e) => {
                      e.stopPropagation();
                      onAdjustSpec(spec);
                    }}
                  >
                    <IconSymbol name="pencil" size={16} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* 刪除按鈕 */}
      {expanded && (
        <Pressable
          style={[styles.deleteBtn, { backgroundColor: colors.error + "18" }]}
          onPress={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          <IconSymbol name="trash" size={16} color={colors.error} />
          <Text style={[styles.deleteBtnText, { color: colors.error }]}>刪除商品</Text>
        </Pressable>
      )}
    </View>
  );
}

// ==================== 調整 Modal ====================
function AdjustModal({
  visible,
  item,
  spec,
  onClose,
  onAdjust,
}: {
  visible: boolean;
  item: InventoryItem | null;
  spec: ItemSpec | null;
  onClose: () => void;
  onAdjust: (delta: number, notes: string, type: OperationType) => Promise<void>;
}) {
  const colors = useColors();
  const [delta, setDelta] = useState("1");
  const [notes, setNotes] = useState("");
  const [type, setType] = useState<OperationType>("out");
  const [loading, setLoading] = useState(false);

  if (!spec || !item) return null;

  const handleAdjust = async () => {
    const num = parseInt(delta, 10);
    if (isNaN(num) || num <= 0) {
      Alert.alert("錯誤", "請輸入有效的數量");
      return;
    }

    setLoading(true);
    try {
      await onAdjust(type === "in" ? num : -num, notes, type);
      setDelta("1");
      setNotes("");
      setType("out");
      onClose();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      Alert.alert("錯誤", "調整失敗");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={[styles.modalOverlay, { backgroundColor: colors.background + "99" }]}
      >
        <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              調整 {item.name} - {spec.name}
            </Text>
            <Pressable onPress={onClose}>
              <IconSymbol name="xmark" size={20} color={colors.muted} />
            </Pressable>
          </View>

          <View style={styles.modalBody}>
            {/* 操作類型 */}
            <View style={styles.typeSelector}>
              {(["in", "out", "adjust"] as OperationType[]).map((t) => (
                <Pressable
                  key={t}
                  style={[
                    styles.typeBtn,
                    {
                      backgroundColor: type === t ? colors.primary : colors.background,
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

            {/* 當前庫存 */}
            <View style={[styles.infoBox, { backgroundColor: colors.background }]}>
              <Text style={[styles.infoLabel, { color: colors.muted }]}>當前庫存</Text>
              <Text style={[styles.infoValue, { color: colors.foreground }]}>
                {spec.quantity} {spec.unit}
              </Text>
            </View>

            {/* 數量輸入 */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.foreground }]}>數量</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.foreground,
                  },
                ]}
                value={delta}
                onChangeText={setDelta}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={colors.muted}
              />
            </View>

            {/* 備註 */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.foreground }]}>備註</Text>
              <TextInput
                style={[
                  styles.input,
                  styles.textarea,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.foreground,
                  },
                ]}
                value={notes}
                onChangeText={setNotes}
                placeholder="可選"
                placeholderTextColor={colors.muted}
                multiline
              />
            </View>

            {/* 按鈕 */}
            <View style={styles.buttonGroup}>
              <Pressable
                style={[styles.cancelBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                onPress={onClose}
                disabled={loading}
              >
                <Text style={[styles.cancelBtnText, { color: colors.foreground }]}>取消</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmBtn, { backgroundColor: colors.primary, opacity: loading ? 0.6 : 1 }]}
                onPress={handleAdjust}
                disabled={loading}
              >
                <Text style={styles.confirmBtnText}>
                  {loading ? "處理中..." : "確認"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ==================== 主畫面 ====================
export default function InventoryScreen() {
  const colors = useColors();
  const router = useRouter();
  const { state, updateItem, deleteItem, adjustSpecQuantity } = useInventory();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [adjusting, setAdjusting] = useState<{ item: InventoryItem; spec: ItemSpec } | null>(null);

  // 載入分類
  useEffect(() => {
    loadCategories().then(setCategories);
  }, []);

  // 過濾商品
  const filtered = state.items.filter((item) => {
    const matchSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const matchCategory = !selectedCategory || item.category === selectedCategory;
    return matchSearch && matchCategory;
  });

  // 刪除商品
  const handleDeleteItem = (item: InventoryItem) => {
    Alert.alert("刪除商品", `確定要刪除「${item.name}」吗？`, [
      { text: "取消", style: "cancel" },
      {
        text: "刪除",
        style: "destructive",
        onPress: () => {
          deleteItem(item.id);
        },
      },
    ]);
  };

  // 調整庫存
  const handleAdjustSpec = async (
    delta: number,
    notes: string,
    type: OperationType
  ) => {
    if (!adjusting) return;

    const { item, spec } = adjusting;
    const newQuantity = spec.quantity + delta;

    if (newQuantity < 0) {
      Alert.alert("錯誤", "庫存不足");
      return;
    }

    const updatedItem = {
      ...item,
      specs: item.specs.map((s) =>
        s.id === spec.id ? { ...s, quantity: newQuantity } : s
      ),
      updatedAt: new Date().toISOString(),
    };

    await updateItem(updatedItem);
    await adjustSpecQuantity(item.id, spec.id, delta, type, notes);

    setAdjusting(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 頂部導航 */}
      <View style={[styles.navbar, { borderBottomColor: colors.border }]}>
        <Text style={[styles.navTitle, { color: colors.foreground }]}>庫存</Text>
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
          placeholder="搜尋商品..."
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
      <FlatList
        data={[{ id: "all", name: "全部" }, ...categories.map((c) => ({ id: c, name: c }))]}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryFilter}
        renderItem={({ item }) => (
          <Pressable
            style={[
              styles.categoryTag,
              {
                backgroundColor:
                  (item.id === "all" && !selectedCategory) || selectedCategory === item.id
                    ? colors.primary
                    : colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={() =>
              setSelectedCategory(item.id === "all" ? null : item.id)
            }
          >
            <Text
              style={[
                styles.categoryTagText,
                {
                  color:
                    (item.id === "all" && !selectedCategory) || selectedCategory === item.id
                      ? "#fff"
                      : colors.foreground,
                },
              ]}
            >
              {item.name}
            </Text>
          </Pressable>
        )}
      />

      {/* 商品列表 */}
      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <IconSymbol name="cube.box.fill" size={48} color={colors.border} />
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            {state.items.length === 0 ? "尚無商品" : "沒有符合的商品"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <ItemCard
              item={item}
              onDelete={() => handleDeleteItem(item)}
              onAdjustSpec={(spec) => setAdjusting({ item, spec })}
            />
          )}
        />
      )}

      {/* 調整 Modal */}
      <AdjustModal
        visible={!!adjusting}
        item={adjusting?.item ?? null}
        spec={adjusting?.spec ?? null}
        onClose={() => setAdjusting(null)}
        onAdjust={handleAdjustSpec}
      />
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
  navTitle: {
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
  categoryFilter: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 6,
  },
  categoryTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  categoryTagText: {
    fontSize: 12,
    fontWeight: "600",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  itemContainer: {
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
  },
  itemHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  itemHeaderLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    fontSize: 15,
    fontWeight: "600",
  },
  itemCategory: {
    fontSize: 12,
  },
  itemHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  totalQty: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  totalQtyText: {
    fontSize: 16,
    fontWeight: "700",
  },
  specsList: {
    borderTopWidth: 0.5,
  },
  specItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
  },
  specItemLeft: {
    flex: 1,
    gap: 4,
  },
  specItemName: {
    fontSize: 13,
    fontWeight: "600",
  },
  specItemMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  specItemQty: {
    fontSize: 12,
    fontWeight: "600",
  },
  specItemThreshold: {
    fontSize: 11,
  },
  specItemRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  adjustBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginHorizontal: 12,
    marginBottom: 10,
    paddingVertical: 10,
    borderRadius: 8,
  },
  deleteBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "80%",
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
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },
  modalBody: {
    padding: 16,
    gap: 16,
  },
  typeSelector: {
    flexDirection: "row",
    gap: 8,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
  },
  typeBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
  infoBox: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  infoLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 18,
    fontWeight: "700",
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textarea: {
    minHeight: 60,
    textAlignVertical: "top",
  },
  buttonGroup: {
    flexDirection: "row",
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
  },
});
