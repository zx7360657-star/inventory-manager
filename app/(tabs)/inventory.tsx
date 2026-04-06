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
  ScrollView,
} from "react-native";
import { useState, useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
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
  onQuickAdjust,
}: {
  item: InventoryItem;
  onDelete: () => void;
  onAdjustSpec: (spec: ItemSpec) => void;
  onQuickAdjust: (spec: ItemSpec, type: "in" | "out") => void;
}) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [longPressTimer, setLongPressTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const totalQty = item.specs.reduce((sum, s) => sum + s.quantity, 0);

  const router = useRouter();

  const handleLongPress = () => {
    setShowMenu(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const handlePressIn = () => {
    const timer = setTimeout(() => {
      handleLongPress();
    }, 500) as unknown as ReturnType<typeof setTimeout>;
    setLongPressTimer(timer);
  };

  const handlePressOut = () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      setLongPressTimer(null);
    }
  };

  return (
    <View style={[styles.itemContainer, { backgroundColor: colors.surface }]}>
      {/* 商品頭部 */}
      <Pressable
        style={({ pressed }) => [
          styles.itemHeader,
          { opacity: pressed ? 0.85 : 1 },
        ]}
        onPress={() => setExpanded(!expanded)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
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
                    style={[styles.quickBtn, { backgroundColor: colors.success + "18" }]}
                    onPress={(e) => {
                      e.stopPropagation();
                      onQuickAdjust(spec, "in");
                    }}
                  >
                    <IconSymbol name="arrow.up" size={14} color={colors.success} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.quickBtn, { backgroundColor: colors.error + "18" }]}
                    onPress={(e) => {
                      e.stopPropagation();
                      onQuickAdjust(spec, "out");
                    }}
                  >
                    <IconSymbol name="arrow.down" size={14} color={colors.error} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* 長按菜單 */}
      {showMenu && (
        <View style={[styles.contextMenu, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Pressable
            style={[styles.menuItem, { borderBottomColor: colors.border }]}
            onPress={() => {
              setShowMenu(false);
              router.push({ pathname: "/item/[id]", params: { id: item.id } });
            }}
          >
            <IconSymbol name="pencil" size={16} color={colors.primary} />
            <Text style={[styles.menuItemText, { color: colors.primary }]}>編輯商品</Text>
          </Pressable>
          <Pressable
            style={[styles.menuItem, { borderBottomColor: colors.border }]}
            onPress={() => {
              setShowMenu(false);
              onDelete();
            }}
          >
            <IconSymbol name="trash" size={16} color={colors.error} />
            <Text style={[styles.menuItemText, { color: colors.error }]}>刪除商品</Text>
          </Pressable>
          <Pressable
            style={styles.menuItem}
            onPress={() => setShowMenu(false)}
          >
            <IconSymbol name="xmark" size={16} color={colors.muted} />
            <Text style={[styles.menuItemText, { color: colors.muted }]}>關閉</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ==================== 快速調整 Modal ====================
function QuickAdjustModal({
  visible,
  item,
  spec,
  type,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  item: InventoryItem | null;
  spec: ItemSpec | null;
  type: "in" | "out" | null;
  onClose: () => void;
  onConfirm: (delta: number, notes: string) => Promise<void>;
}) {
  const colors = useColors();
  const [delta, setDelta] = useState("1");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  if (!spec || !item || !type) return null;

  const handleConfirm = async () => {
    const num = parseInt(delta, 10);
    if (isNaN(num) || num <= 0) {
      Alert.alert("錯誤", "請輸入有效的數量");
      return;
    }

    setLoading(true);
    try {
      await onConfirm(type === "in" ? num : -num, notes);
      setDelta("1");
      setNotes("");
      onClose();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      Alert.alert("錯誤", "調整失敗");
    } finally {
      setLoading(false);
    }
  };

  const typeLabel = type === "in" ? "入庫" : "出庫";
  const typeColor = type === "in" ? colors.success : colors.error;

  return (
    <Modal visible={visible} transparent animationType="slide">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={[styles.modalOverlay, { backgroundColor: colors.background + "99" }]}
      >
        <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {typeLabel} {item.name} - {spec.name}
            </Text>
            <Pressable onPress={onClose}>
              <IconSymbol name="xmark" size={20} color={colors.muted} />
            </Pressable>
          </View>

          <View style={styles.modalBody}>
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
                autoFocus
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
                style={[styles.confirmBtn, { backgroundColor: typeColor, opacity: loading ? 0.6 : 1 }]}
                onPress={handleConfirm}
                disabled={loading}
              >
                <Text style={styles.confirmBtnText}>
                  {loading ? "處理中..." : typeLabel}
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
  const [quickAdjust, setQuickAdjust] = useState<{
    item: InventoryItem;

    spec: ItemSpec;
    type: "in" | "out";
  } | null>(null);

  const params = useLocalSearchParams();

  // 處理來自首頁的入庫請求
  useEffect(() => {
    if (params.showStockModal === "true" && params.itemId && params.specId) {
      const item = state.items.find((i) => i.id === params.itemId);
      const spec = item?.specs.find((s) => s.id === params.specId);
      if (item && spec) {
        setQuickAdjust({ item, spec, type: "in" });
      }
    }
  }, [params.showStockModal, params.itemId, params.specId, state.items.length]);

  // 載入分類 - 每當 items 變更時都重新載入
  useEffect(() => {
    loadCategories().then(setCategories);
  }, [state.items]);

  // 過濾商品
  const filtered = state.items.filter((item: InventoryItem) => {
    const matchSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const matchCategory = !selectedCategory || item.category === selectedCategory;
    return matchSearch && matchCategory;
  });

  // 刪除商品
  const handleDeleteItem = (item: InventoryItem) => {
    Alert.alert("刪除商品", `確定要刪除「${item.name}」嗎？`, [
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

  // 快速調整庫存
  const handleQuickAdjust = async (delta: number, notes: string) => {
    if (!quickAdjust) return;

    const { item, spec, type } = quickAdjust;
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
    setQuickAdjust(null);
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryFilter}
      >
        {[{ id: "all", name: "全部" }, ...categories.map((c: string) => ({ id: c, name: c }))].map(
          (item) => (
            <Pressable
              key={item.id}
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
                numberOfLines={1}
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
          )
        )}
      </ScrollView>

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
              onAdjustSpec={(spec) => {
                // 點擊編輯按鈕進入詳情頁面
                router.push({ pathname: "/item/[id]", params: { id: item.id } });
              }}
              onQuickAdjust={(spec, type) => {
                setQuickAdjust({ item, spec, type });
              }}
            />
          )}
        />
      )}

      {/* 快速調整 Modal */}
      <QuickAdjustModal
        visible={!!quickAdjust}
        item={quickAdjust?.item ?? null}
        spec={quickAdjust?.spec ?? null}
        type={quickAdjust?.type ?? null}
        onClose={() => setQuickAdjust(null)}
        onConfirm={handleQuickAdjust}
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
    borderRadius: 8,
    borderWidth: 0.5,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  categoryFilter: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    alignItems: "center",
  },
  categoryTag: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 0.5,
    minWidth: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryTagText: {
    fontSize: 13,
    fontWeight: "600",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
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
  itemContainer: {
    borderRadius: 8,
    overflow: "hidden",
    marginBottom: 8,
    borderWidth: 0.5,
  },
  itemHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  itemHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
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
  },
  itemName: {
    fontSize: 14,
    fontWeight: "600",
  },
  itemCategory: {
    fontSize: 12,
    marginTop: 2,
  },
  itemHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  totalQty: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  totalQtyText: {
    fontSize: 14,
    fontWeight: "600",
  },
  specsList: {
    borderTopWidth: 0.5,
    paddingVertical: 8,
  },
  specItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 0.5,
  },
  specItemLeft: {
    flex: 1,
  },
  specItemName: {
    fontSize: 12,
    fontWeight: "600",
  },
  specItemMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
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
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  quickBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  contextMenu: {
    borderTopWidth: 0.5,
    borderBottomWidth: 0.5,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  menuItemText: {
    fontSize: 14,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 16,
  },
  infoBox: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
  },
  infoLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: "600",
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  input: {
    borderWidth: 0.5,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textarea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  buttonGroup: {
    flexDirection: "row",
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 0.5,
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
