import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  Pressable,
  Modal,
  StyleSheet,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useInventory } from "@/lib/inventory-context";
import { useColors } from "@/hooks/use-colors";
import { InventoryItem, getStockStatus } from "@/lib/types";
import { loadCategories, addCategory } from "@/lib/category-storage";

// ==================== 庫存狀態標籤 ====================
function StockBadge({ item }: { item: InventoryItem }) {
  const status = getStockStatus(item);
  const colors = useColors();

  const config = {
    ok: { label: "充足", bg: colors.success + "22", text: colors.success },
    low: { label: "低庫存", bg: colors.warning + "22", text: colors.warning },
    out: { label: "缺貨", bg: colors.error + "22", text: colors.error },
  }[status];

  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <Text style={[styles.badgeText, { color: config.text }]}>{config.label}</Text>
    </View>
  );
}

// ==================== 商品卡片 ====================
function ItemCard({
  item,
  onPress,
  onLongPress,
}: {
  item: InventoryItem;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const colors = useColors();
  const status = getStockStatus(item);

  const borderColor =
    status === "out"
      ? colors.error
      : status === "low"
      ? colors.warning
      : colors.border;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleRow}>
          <Text style={[styles.cardName, { color: colors.foreground }]} numberOfLines={1}>
            {item.name}
          </Text>
          <StockBadge item={item} />
        </View>
        <Text style={[styles.cardCategory, { color: colors.muted }]}>{item.category}</Text>
      </View>
      <View style={styles.cardFooter}>
        <View style={styles.quantityRow}>
          <Text
            style={[
              styles.quantityText,
              {
                color:
                  status === "out"
                    ? colors.error
                    : status === "low"
                    ? colors.warning
                    : colors.primary,
              },
            ]}
          >
            {item.quantity}
          </Text>
          <Text style={[styles.unitText, { color: colors.muted }]}> {item.unit}</Text>
        </View>
        {item.lowStockThreshold > 0 && (
          <Text style={[styles.thresholdText, { color: colors.muted }]}>
            門檻 {item.lowStockThreshold} {item.unit}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

// ==================== 快速扣庫存 Modal ====================
function QuickDeductModal({
  item,
  visible,
  onClose,
}: {
  item: InventoryItem | null;
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const { adjustQuantity } = useInventory();
  const [amount, setAmount] = useState("1");
  const [notes, setNotes] = useState("");

  const handleDeduct = useCallback(async () => {
    if (!item) return;
    const n = parseInt(amount, 10);
    if (isNaN(n) || n <= 0) {
      Alert.alert("錯誤", "請輸入有效的扣除數量");
      return;
    }
    if (n > item.quantity) {
      Alert.alert("庫存不足", `目前庫存僅剩 ${item.quantity} ${item.unit}`);
      return;
    }
    await adjustQuantity(item.id, -n, "out", notes || undefined);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setAmount("1");
    setNotes("");
    onClose();
  }, [item, amount, notes, adjustQuantity, onClose]);

  if (!item) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <Pressable
            style={[styles.modalSheet, { backgroundColor: colors.surface }]}
            onPress={() => {}}
          >
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              扣除庫存
            </Text>
            <Text style={[styles.modalItemName, { color: colors.muted }]}>
              {item.name} · 目前 {item.quantity} {item.unit}
            </Text>

            <Text style={[styles.inputLabel, { color: colors.foreground }]}>扣除數量</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
              ]}
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              returnKeyType="done"
              placeholder="輸入數量"
              placeholderTextColor={colors.muted}
            />

            <Text style={[styles.inputLabel, { color: colors.foreground }]}>備註（選填）</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
              ]}
              value={notes}
              onChangeText={setNotes}
              returnKeyType="done"
              placeholder="輸入備註"
              placeholderTextColor={colors.muted}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]}
                onPress={onClose}
              >
                <Text style={[styles.cancelBtnText, { color: colors.muted }]}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.confirmBtn, { backgroundColor: colors.primary }]}
                onPress={handleDeduct}
              >
                <Text style={styles.confirmBtnText}>確認扣除</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

// ==================== 主畫面 ====================
export default function InventoryScreen() {
  const colors = useColors();
  const router = useRouter();
  const { state, deleteItem } = useInventory();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [deductItem, setDeductItem] = useState<InventoryItem | null>(null);
  const [deductVisible, setDeductVisible] = useState(false);
  const [savedCategories, setSavedCategories] = useState<string[]>([]);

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
    return state.items
      .filter((item) => {
        const matchSearch =
          search === "" || item.name.toLowerCase().includes(search.toLowerCase());
        const matchCat = selectedCategory === null || item.category === selectedCategory;
        return matchSearch && matchCat;
      })
      .sort((a, b) => {
        // 低庫存/缺貨排在前面
        const sa = getStockStatus(a);
        const sb = getStockStatus(b);
        const order = { out: 0, low: 1, ok: 2 };
        return order[sa] - order[sb];
      });
  }, [state.items, search, selectedCategory]);

  const handleLongPress = useCallback((item: InventoryItem) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setDeductItem(item);
    setDeductVisible(true);
  }, []);

  const handleDelete = useCallback(
    (item: InventoryItem) => {
      Alert.alert("刪除商品", `確定要刪除「${item.name}」嗎？`, [
        { text: "取消", style: "cancel" },
        {
          text: "刪除",
          style: "destructive",
          onPress: () => deleteItem(item.id),
        },
      ]);
    },
    [deleteItem]
  );

  const renderItem = useCallback(
    ({ item }: { item: InventoryItem }) => (
      <View style={styles.cardWrapper}>
        <ItemCard
          item={item}
          onPress={() => router.push({ pathname: "/item/[id]", params: { id: item.id } })}
          onLongPress={() => handleLongPress(item)}
        />
        <Pressable
          style={[styles.deleteBtn, { backgroundColor: colors.error + "15" }]}
          onPress={() => handleDelete(item)}
        >
          <IconSymbol name="trash" size={18} color={colors.error} />
        </Pressable>
      </View>
    ),
    [router, handleLongPress, handleDelete, colors]
  );

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 標題列 */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>庫存管理</Text>
        <Pressable
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push("/item/form")}
        >
          <IconSymbol name="plus" size={20} color="#fff" />
        </Pressable>
      </View>

      {/* 搜尋欄 */}
      <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <IconSymbol name="magnifyingglass" size={18} color={colors.muted} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          value={search}
          onChangeText={setSearch}
          placeholder="搜尋商品名稱..."
          placeholderTextColor={colors.muted}
          returnKeyType="search"
        />
        {search !== "" && (
          <Pressable onPress={() => setSearch("")}>
            <IconSymbol name="xmark" size={16} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {/* 分類篩選 */}
      {categories.length > 0 && (
        <FlatList
          horizontal
          data={[null, ...categories]}
          keyExtractor={(item) => item ?? "__all__"}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryList}
          renderItem={({ item: cat }) => {
            const active = cat === selectedCategory;
            return (
              <Pressable
                style={[
                  styles.categoryChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    { color: active ? "#fff" : colors.muted },
                  ]}
                >
                  {cat ?? "全部"}
                </Text>
              </Pressable>
            );
          }}
        />
      )}

      {/* 商品列表 */}
      {state.isLoading ? (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: colors.muted }]}>載入中...</Text>
        </View>
      ) : filteredItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <IconSymbol name="cube.box.fill" size={56} color={colors.border} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            {state.items.length === 0 ? "尚無商品" : "找不到符合的商品"}
          </Text>
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            {state.items.length === 0
              ? "點擊右上角「+」新增第一個商品"
              : "請嘗試其他搜尋條件"}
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
          data={filteredItems}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* 快速扣庫存 Modal */}
      <QuickDeductModal
        item={deductItem}
        visible={deductVisible}
        onClose={() => setDeductVisible(false)}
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
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  categoryList: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: "500",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  cardWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  card: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 8,
  },
  cardHeader: {
    gap: 2,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardName: {
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },
  cardCategory: {
    fontSize: 12,
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  quantityRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  quantityText: {
    fontSize: 28,
    fontWeight: "700",
  },
  unitText: {
    fontSize: 14,
  },
  thresholdText: {
    fontSize: 12,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyContainer: {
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
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyAddBtnText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 36,
    gap: 12,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  modalItemName: {
    fontSize: 14,
    marginBottom: 4,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: -4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelBtn: {
    borderWidth: 1,
  },
  confirmBtn: {},
  cancelBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  confirmBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
});
