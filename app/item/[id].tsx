import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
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
import { ItemSpec, HistoryRecord, getSpecStockStatus, OperationType } from "@/lib/types";
import { loadUnits } from "@/lib/unit-storage";
import { generateId } from "@/lib/storage";

// ==================== 規格卡片 ====================
function SpecCardDetail({
  spec,
  onEdit,
  onDelete,
}: {
  spec: ItemSpec;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const colors = useColors();
  const status = getSpecStockStatus(spec);
  const statusColor =
    status === "out" ? colors.error : status === "low" ? colors.warning : colors.success;
  const statusLabel = status === "out" ? "缺貨" : status === "low" ? "低庫存" : "充足";

  return (
    <View style={[styles.specCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.specCardHeader}>
        <View>
          <Text style={[styles.specName, { color: colors.foreground }]}>{spec.name}</Text>
          <Text style={[styles.specQty, { color: colors.muted }]}>
            {spec.quantity} {spec.unit}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: statusColor + "18" }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
        </View>
      </View>
      {spec.lowStockThreshold > 0 && (
        <Text style={[styles.specThreshold, { color: colors.muted }]}>
          低庫存門檻: {spec.lowStockThreshold}
        </Text>
      )}
      <View style={styles.specActions}>
        <Pressable style={[styles.actionBtn, { backgroundColor: colors.primary + "18" }]} onPress={onEdit}>
          <IconSymbol name="pencil" size={16} color={colors.primary} />
          <Text style={[styles.actionBtnText, { color: colors.primary }]}>編輯</Text>
        </Pressable>
        <Pressable style={[styles.actionBtn, { backgroundColor: colors.error + "18" }]} onPress={onDelete}>
          <IconSymbol name="trash" size={16} color={colors.error} />
          <Text style={[styles.actionBtnText, { color: colors.error }]}>刪除</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ==================== 規格編輯 Modal ====================
function SpecEditModal({
  visible,
  spec,
  units,
  onClose,
  onSave,
}: {
  visible: boolean;
  spec: ItemSpec | null;
  units: string[];
  onClose: () => void;
  onSave: (spec: ItemSpec) => void;
}) {
  const colors = useColors();
  const [name, setName] = useState(spec?.name ?? "");
  const [quantity, setQuantity] = useState(spec?.quantity.toString() ?? "0");
  const [unit, setUnit] = useState(spec?.unit ?? "");
  const [threshold, setThreshold] = useState(spec?.lowStockThreshold.toString() ?? "0");
  const [showUnitPicker, setShowUnitPicker] = useState(false);
  const [customUnit, setCustomUnit] = useState("");

  if (!spec) return null;

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert("錯誤", "請輸入規格名稱");
      return;
    }
    if (!unit.trim()) {
      Alert.alert("錯誤", "請選擇或輸入單位");
      return;
    }

    const qty = parseInt(quantity, 10);
    const thresh = parseInt(threshold, 10);
    if (isNaN(qty) || qty < 0) {
      Alert.alert("錯誤", "請輸入有效的數量");
      return;
    }

    onSave({
      ...spec,
      name: name.trim(),
      quantity: qty,
      unit: unit.trim(),
      lowStockThreshold: isNaN(thresh) ? 0 : thresh,
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={[styles.modalOverlay, { backgroundColor: colors.background + "99" }]}
      >
        <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>編輯規格</Text>
            <Pressable onPress={onClose}>
              <IconSymbol name="xmark" size={20} color={colors.muted} />
            </Pressable>
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            {/* 規格名稱 */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.foreground }]}>規格名稱</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
                ]}
                value={name}
                onChangeText={setName}
                placeholder="例如: 7尺、S號"
                placeholderTextColor={colors.muted}
              />
            </View>

            {/* 數量 */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.foreground }]}>庫存數量</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
                ]}
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={colors.muted}
              />
            </View>

            {/* 單位 */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.foreground }]}>單位</Text>
              <Pressable
                style={[styles.unitSelector, { backgroundColor: colors.background, borderColor: colors.border }]}
                onPress={() => setShowUnitPicker(!showUnitPicker)}
              >
                <Text style={[styles.unitSelectorText, { color: unit ? colors.foreground : colors.muted }]}>
                  {unit || "選擇或輸入單位"}
                </Text>
                <IconSymbol name="chevron.down" size={16} color={colors.muted} />
              </Pressable>

              {showUnitPicker && (
                <View style={[styles.unitList, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  {units.map((u) => (
                    <Pressable
                      key={u}
                      style={[styles.unitItem, { borderBottomColor: colors.border }]}
                      onPress={() => {
                        setUnit(u);
                        setShowUnitPicker(false);
                      }}
                    >
                      <Text style={[styles.unitItemText, { color: colors.foreground }]}>{u}</Text>
                      {unit === u && <IconSymbol name="checkmark" size={16} color={colors.primary} />}
                    </Pressable>
                  ))}
                </View>
              )}

              {/* 自訂單位輸入 */}
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground, marginTop: 8 },
                ]}
                value={customUnit}
                onChangeText={(text) => {
                  setCustomUnit(text);
                  if (text.trim()) setUnit(text.trim());
                }}
                placeholder="或輸入自訂單位"
                placeholderTextColor={colors.muted}
              />
            </View>

            {/* 低庫存門檻 */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.foreground }]}>低庫存門檻 (選填)</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
                ]}
                value={threshold}
                onChangeText={setThreshold}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={colors.muted}
              />
            </View>
          </ScrollView>

          <View style={styles.buttonGroup}>
            <Pressable
              style={[styles.cancelBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
              onPress={onClose}
            >
              <Text style={[styles.cancelBtnText, { color: colors.foreground }]}>取消</Text>
            </Pressable>
            <Pressable style={[styles.confirmBtn, { backgroundColor: colors.primary }]} onPress={handleSave}>
              <Text style={styles.confirmBtnText}>保存</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ==================== 主畫面 ====================
export default function ItemDetailScreen() {
  const colors = useColors();
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { state, updateItem } = useInventory();
  const [units, setUnits] = useState<string[]>([]);
  const [editingSpec, setEditingSpec] = useState<ItemSpec | null>(null);
  const [isAddingSpec, setIsAddingSpec] = useState(false);

  // 載入單位
  React.useEffect(() => {
    loadUnits().then(setUnits);
  }, []);

  // 查找商品
  const item = useMemo(() => state.items.find((i) => i.id === id), [state.items, id]);

  if (!item) {
    return (
      <ScreenContainer>
        <View style={styles.notFound}>
          <Text style={[styles.notFoundText, { color: colors.muted }]}>商品未找到</Text>
        </View>
      </ScreenContainer>
    );
  }

  // 相關操作紀錄
  const relatedHistory = useMemo(
    () => state.history.filter((h) => h.itemId === item.id).slice(0, 10),
    [state.history, item.id]
  );

  // 編輯規格
  const handleEditSpec = async (updatedSpec: ItemSpec) => {
    const updated = {
      ...item,
      specs: item.specs.map((s) => (s.id === updatedSpec.id ? updatedSpec : s)),
      updatedAt: new Date().toISOString(),
    };
    await updateItem(updated);
    setEditingSpec(null);
  };

  // 新增規格
  const handleAddSpec = async (newSpec: ItemSpec) => {
    const updated = {
      ...item,
      specs: [...item.specs, newSpec],
      updatedAt: new Date().toISOString(),
    };
    await updateItem(updated);
    setIsAddingSpec(false);
  };

  // 刪除規格
  const handleDeleteSpec = (specId: string) => {
    if (item.specs.length === 1) {
      Alert.alert("錯誤", "商品至少需要一個規格");
      return;
    }

    Alert.alert("刪除規格", "確定要刪除此規格嗎？", [
      { text: "取消", style: "cancel" },
      {
        text: "刪除",
        style: "destructive",
        onPress: async () => {
          const updated = {
            ...item,
            specs: item.specs.filter((s) => s.id !== specId),
            updatedAt: new Date().toISOString(),
          };
          await updateItem(updated);
        },
      },
    ]);
  };

  // 新規格物件 - 每次打開新增 Modal 時都重新生成 ID
  const newSpec: ItemSpec = useMemo(
    () => ({
      id: generateId(),
      name: "",
      quantity: 0,
      unit: "",
      lowStockThreshold: 0,
    }),
    [isAddingSpec, item.id] // 加入 item.id 確保每次都重新計算
  );

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 頂部導航 */}
      <View style={[styles.navbar, { borderBottomColor: colors.border }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <IconSymbol name="chevron.left" size={22} color={colors.primary} />
        </Pressable>
        <Text style={[styles.navTitle, { color: colors.foreground }]} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* 商品資訊 */}
        <View style={[styles.infoBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.muted }]}>分類</Text>
            <Text style={[styles.infoValue, { color: colors.foreground }]}>{item.category}</Text>
          </View>
          {item.notes && (
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.muted }]}>備註</Text>
              <Text style={[styles.infoValue, { color: colors.foreground }]}>{item.notes}</Text>
            </View>
          )}
        </View>

        {/* 規格列表 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>規格管理</Text>
            <Pressable
              style={[styles.addSpecBtn, { backgroundColor: colors.primary }]}
              onPress={() => setIsAddingSpec(true)}
            >
              <IconSymbol name="plus" size={16} color="#fff" />
              <Text style={styles.addSpecBtnText}>新增規格</Text>
            </Pressable>
          </View>

          {item.specs.map((spec) => (
            <SpecCardDetail
              key={spec.id}
              spec={spec}
              onEdit={() => setEditingSpec(spec)}
              onDelete={() => handleDeleteSpec(spec.id)}
            />
          ))}
        </View>

        {/* 操作紀錄 */}
        {relatedHistory.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>最近操作</Text>
            {relatedHistory.map((record) => (
              <View
                key={record.id}
                style={[styles.historyItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={[styles.historyType, { color: colors.foreground }]}>
                  {record.operationType === "in" ? "入庫" : record.operationType === "out" ? "出庫" : "調整"}
                </Text>
                <Text style={[styles.historyQty, { color: colors.foreground }]}>
                  {record.specName} {record.quantityChange > 0 ? "+" : ""}{record.quantityChange}
                </Text>
                <Text style={[styles.historyTime, { color: colors.muted }]}>
                  {new Date(record.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* 規格編輯 Modal */}
      <SpecEditModal
        visible={!!editingSpec}
        spec={editingSpec}
        units={units}
        onClose={() => setEditingSpec(null)}
        onSave={handleEditSpec}
      />

      {/* 新增規格 Modal */}
      <SpecEditModal
        visible={isAddingSpec}
        spec={newSpec}
        units={units}
        onClose={() => setIsAddingSpec(false)}
        onSave={handleAddSpec}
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
  backBtn: {
    padding: 4,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  infoBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "500",
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  addSpecBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addSpecBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#fff",
  },
  specCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  specCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  specName: {
    fontSize: 15,
    fontWeight: "600",
  },
  specQty: {
    fontSize: 12,
    marginTop: 2,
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
  specThreshold: {
    fontSize: 11,
  },
  specActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "90%",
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
  },
  modalBody: {
    padding: 16,
    gap: 16,
  },
  inputGroup: {
    gap: 6,
  },
  label: {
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
  unitSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  unitSelectorText: {
    fontSize: 14,
    flex: 1,
  },
  unitList: {
    borderWidth: 1,
    borderRadius: 8,
    marginTop: 4,
    maxHeight: 150,
  },
  unitItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
  },
  unitItemText: {
    fontSize: 14,
  },
  buttonGroup: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    borderTopWidth: 0.5,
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
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  historyType: {
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  historyQty: {
    fontSize: 13,
    fontWeight: "600",
  },
  historyTime: {
    fontSize: 11,
  },
  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  notFoundText: {
    fontSize: 14,
  },
});
