import React, { useState, useCallback } from "react";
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

// ==================== 操作紀錄項目 ====================
function HistoryItem({ record }: { record: HistoryRecord }) {
  const colors = useColors();
  const isIn = record.quantityChange > 0;
  const isOut = record.quantityChange < 0;

  const iconColor = isIn ? colors.success : isOut ? colors.error : colors.warning;
  const iconName = isIn ? "arrow.up" : isOut ? "arrow.down" : "pencil";
  const typeLabel = record.operationType === "in" ? "入庫" : record.operationType === "out" ? "出庫" : "調整";

  const date = new Date(record.createdAt);
  const dateStr = `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;

  return (
    <View style={[styles.historyItem, { borderBottomColor: colors.border }]}>
      <View style={[styles.historyIcon, { backgroundColor: iconColor + "18" }]}>
        <IconSymbol name={iconName} size={16} color={iconColor} />
      </View>
      <View style={styles.historyContent}>
        <View style={styles.historyRow}>
          <Text style={[styles.historyType, { color: colors.foreground }]}>{typeLabel}</Text>
          <Text style={[styles.historyChange, { color: iconColor }]}>
            {isIn ? "+" : ""}{record.quantityChange}
          </Text>
        </View>
        <View style={styles.historyRow}>
          <Text style={[styles.historyNote, { color: colors.muted }]}>
            {record.specName && `[${record.specName}] `}
            {record.notes || "無備註"}
          </Text>
        </View>
        <Text style={[styles.historyTime, { color: colors.muted }]}>{dateStr}</Text>
      </View>
    </View>
  );
}

// ==================== 庫存調整 Modal ====================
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
  const [delta, setDelta] = useState("0");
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
      setDelta("0");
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
            <ScrollView contentContainerStyle={styles.modalBody}>
              {/* 目前庫存 */}
              <View style={styles.modalSection}>
                <Text style={[styles.modalLabel, { color: colors.muted }]}>目前庫存</Text>
                <Text style={[styles.modalValue, { color: colors.foreground }]}>
                  {spec.quantity} {spec.unit}
                </Text>
              </View>

              {/* 操作類型 */}
              <View style={styles.modalSection}>
                <Text style={[styles.modalLabel, { color: colors.muted }]}>操作類型</Text>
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
              </View>

              {/* 數量 */}
              <View style={styles.modalSection}>
                <Text style={[styles.modalLabel, { color: colors.muted }]}>數量</Text>
                <TextInput
                  style={[
                    styles.modalInput,
                    { color: colors.foreground, borderColor: colors.border },
                  ]}
                  value={delta}
                  onChangeText={setDelta}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                  returnKeyType="done"
                />
              </View>

              {/* 備註 */}
              <View style={styles.modalSection}>
                <Text style={[styles.modalLabel, { color: colors.muted }]}>備註</Text>
                <TextInput
                  style={[
                    styles.modalTextArea,
                    { color: colors.foreground, borderColor: colors.border },
                  ]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="輸入備註..."
                  placeholderTextColor={colors.muted}
                  multiline
                  numberOfLines={2}
                  returnKeyType="done"
                />
              </View>

              {/* 按鈕 */}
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
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </View>
    </Modal>
  );
}

// ==================== 主畫面 ====================
export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useColors();
  const { state, adjustSpecQuantity } = useInventory();

  const item = state.items.find((i) => i.id === id);
  const itemHistory = state.history.filter((r) => r.itemId === id);

  const [selectedSpec, setSelectedSpec] = useState<ItemSpec | null>(item?.specs[0] ?? null);
  const [adjustVisible, setAdjustVisible] = useState(false);

  if (!item) {
    return (
      <ScreenContainer>
        <View style={styles.notFound}>
          <Text style={[styles.notFoundText, { color: colors.muted }]}>商品未找到</Text>
        </View>
      </ScreenContainer>
    );
  }

  const handleAdjust = useCallback(
    async (delta: number, notes: string, type: OperationType) => {
      if (!selectedSpec) return;
      await adjustSpecQuantity(item.id, selectedSpec.id, delta, type, notes);
    },
    [item.id, selectedSpec, adjustSpecQuantity]
  );

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 頂部導航 */}
      <View style={[styles.navbar, { borderBottomColor: colors.border }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <IconSymbol name="chevron.left" size={22} color={colors.primary} />
        </Pressable>
        <Text style={[styles.navTitle, { color: colors.foreground }]}>商品詳情</Text>
        <Pressable style={styles.editBtn} onPress={() => router.push({ pathname: "/item/form", params: { editId: item.id } })}>
          <IconSymbol name="pencil" size={20} color={colors.primary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 商品基本資訊 */}
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.itemName, { color: colors.foreground }]}>{item.name}</Text>
          <View style={styles.infoRow}>
            <View style={styles.infoPair}>
              <Text style={[styles.infoLabel, { color: colors.muted }]}>分類</Text>
              <Text style={[styles.infoValue, { color: colors.foreground }]}>{item.category}</Text>
            </View>
            <View style={styles.infoPair}>
              <Text style={[styles.infoLabel, { color: colors.muted }]}>規格數</Text>
              <Text style={[styles.infoValue, { color: colors.foreground }]}>{item.specs.length}</Text>
            </View>
          </View>
          {item.notes && (
            <View style={styles.notesBox}>
              <Text style={[styles.notesLabel, { color: colors.muted }]}>備註</Text>
              <Text style={[styles.notesText, { color: colors.foreground }]}>{item.notes}</Text>
            </View>
          )}
        </View>

        {/* 規格選擇 */}
        {item.specs.length > 0 && (
          <View style={styles.specsContainer}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>規格</Text>
            <FlatList
              data={item.specs}
              keyExtractor={(spec) => spec.id}
              scrollEnabled={false}
              renderItem={({ item: spec }) => {
                const status = getSpecStockStatus(spec);
                const isSelected = selectedSpec?.id === spec.id;
                const statusColor =
                  status === "out" ? colors.error : status === "low" ? colors.warning : colors.success;

                return (
                  <Pressable
                    style={[
                      styles.specItem,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isSelected ? colors.primary : colors.border,
                        borderWidth: isSelected ? 2 : 1,
                      },
                    ]}
                    onPress={() => setSelectedSpec(spec)}
                  >
                    <View style={styles.specInfo}>
                      <Text style={[styles.specName, { color: colors.foreground }]}>
                        {spec.name}
                      </Text>
                      <Text style={[styles.specQuantity, { color: statusColor }]}>
                        {spec.quantity} {spec.unit}
                      </Text>
                      {spec.lowStockThreshold > 0 && (
                        <Text style={[styles.specThreshold, { color: colors.muted }]}>
                          門檻: {spec.lowStockThreshold}
                        </Text>
                      )}
                    </View>
                    <View
                      style={[
                        styles.specBadge,
                        {
                          backgroundColor: statusColor + "18",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.specBadgeText,
                          {
                            color: statusColor,
                          },
                        ]}
                      >
                        {status === "out" ? "缺貨" : status === "low" ? "低庫存" : "充足"}
                      </Text>
                    </View>
                  </Pressable>
                );
              }}
            />
          </View>
        )}

        {/* 操作按鈕 */}
        {selectedSpec && (
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.success }]}
              onPress={() => {
                setAdjustVisible(true);
              }}
            >
              <IconSymbol name="arrow.up" size={18} color="#fff" />
              <Text style={styles.actionBtnText}>入庫</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.error }]}
              onPress={() => {
                setAdjustVisible(true);
              }}
            >
              <IconSymbol name="arrow.down" size={18} color="#fff" />
              <Text style={styles.actionBtnText}>出庫</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 操作紀錄 */}
        {itemHistory.length > 0 && (
          <View style={styles.historySection}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>操作紀錄</Text>
            <View style={[styles.historyList, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {itemHistory.map((record) => (
                <HistoryItem key={record.id} record={record} />
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* 調整 Modal */}
      <AdjustModal
        visible={adjustVisible}
        spec={selectedSpec}
        onClose={() => setAdjustVisible(false)}
        onAdjust={handleAdjust}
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
  editBtn: {
    padding: 4,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  notFoundText: {
    fontSize: 16,
  },
  section: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  itemName: {
    fontSize: 24,
    fontWeight: "700",
  },
  infoRow: {
    flexDirection: "row",
    gap: 16,
  },
  infoPair: {
    flex: 1,
    gap: 4,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  infoValue: {
    fontSize: 15,
  },
  notesBox: {
    gap: 4,
    marginTop: 4,
  },
  notesLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  notesText: {
    fontSize: 14,
    lineHeight: 20,
  },
  specsContainer: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  specItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 8,
  },
  specInfo: {
    flex: 1,
    gap: 4,
  },
  specName: {
    fontSize: 16,
    fontWeight: "600",
  },
  specQuantity: {
    fontSize: 18,
    fontWeight: "700",
  },
  specThreshold: {
    fontSize: 12,
  },
  specBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  specBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  historySection: {
    gap: 8,
  },
  historyList: {
    borderRadius: 12,
    borderWidth: 1,
  },
  historyItem: {
    flexDirection: "row",
    gap: 10,
    padding: 12,
    borderBottomWidth: 0.5,
  },
  historyIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  historyContent: {
    flex: 1,
    gap: 2,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  historyType: {
    fontSize: 13,
    fontWeight: "600",
  },
  historyChange: {
    fontSize: 15,
    fontWeight: "700",
  },
  historyNote: {
    fontSize: 12,
  },
  historyTime: {
    fontSize: 11,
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
    fontSize: 18,
    fontWeight: "700",
  },
  modalBody: {
    padding: 16,
    gap: 16,
  },
  modalSection: {
    gap: 8,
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
    minHeight: 60,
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
