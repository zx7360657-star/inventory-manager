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
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useInventory } from "@/lib/inventory-context";
import { useColors } from "@/hooks/use-colors";
import { InventoryItem, HistoryRecord, getStockStatus, OperationType } from "@/lib/types";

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
            {record.notes || "無備註"}
          </Text>
          <Text style={[styles.historyDate, { color: colors.muted }]}>{dateStr}</Text>
        </View>
        <Text style={[styles.historyQuantity, { color: colors.muted }]}>
          {record.quantityBefore} → {record.quantityAfter}
        </Text>
      </View>
    </View>
  );
}

// ==================== 調整庫存 Modal ====================
function AdjustModal({
  item,
  visible,
  onClose,
}: {
  item: InventoryItem;
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const { adjustQuantity } = useInventory();
  const [mode, setMode] = useState<"in" | "out">("in");
  const [amount, setAmount] = useState("1");
  const [notes, setNotes] = useState("");

  const handleConfirm = useCallback(async () => {
    const n = parseInt(amount, 10);
    if (isNaN(n) || n <= 0) {
      Alert.alert("錯誤", "請輸入有效數量");
      return;
    }
    if (mode === "out" && n > item.quantity) {
      Alert.alert("庫存不足", `目前庫存僅剩 ${item.quantity} ${item.unit}`);
      return;
    }
    const delta = mode === "in" ? n : -n;
    await adjustQuantity(item.id, delta, mode as OperationType, notes || undefined);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setAmount("1");
    setNotes("");
    onClose();
  }, [item, mode, amount, notes, adjustQuantity, onClose]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]} onPress={() => {}}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <Text style={[styles.sheetTitle, { color: colors.foreground }]}>調整庫存</Text>

            {/* 入庫/出庫切換 */}
            <View style={[styles.modeSwitch, { backgroundColor: colors.background, borderColor: colors.border }]}>
              {(["in", "out"] as const).map((m) => (
                <Pressable
                  key={m}
                  style={[
                    styles.modeBtn,
                    mode === m && { backgroundColor: m === "in" ? colors.success : colors.error },
                  ]}
                  onPress={() => setMode(m)}
                >
                  <Text
                    style={[
                      styles.modeBtnText,
                      { color: mode === m ? "#fff" : colors.muted },
                    ]}
                  >
                    {m === "in" ? "入庫 +" : "出庫 -"}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.foreground }]}>數量</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              returnKeyType="done"
              placeholder="輸入數量"
              placeholderTextColor={colors.muted}
            />

            <Text style={[styles.label, { color: colors.foreground }]}>備註（選填）</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
              value={notes}
              onChangeText={setNotes}
              returnKeyType="done"
              placeholder="輸入備註"
              placeholderTextColor={colors.muted}
            />

            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[styles.btn, styles.cancelBtn, { borderColor: colors.border }]}
                onPress={onClose}
              >
                <Text style={[styles.cancelText, { color: colors.muted }]}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.btn,
                  { backgroundColor: mode === "in" ? colors.success : colors.error },
                ]}
                onPress={handleConfirm}
              >
                <Text style={styles.confirmText}>確認</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

// ==================== 主畫面 ====================
export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useColors();
  const { state } = useInventory();
  const [adjustVisible, setAdjustVisible] = useState(false);

  const item = state.items.find((i) => i.id === id);
  const recentHistory = state.history
    .filter((r) => r.itemId === id)
    .slice(0, 10);

  if (!item) {
    return (
      <ScreenContainer>
        <View style={styles.notFound}>
          <Text style={[styles.notFoundText, { color: colors.muted }]}>找不到此商品</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={[styles.backLink, { color: colors.primary }]}>返回</Text>
          </TouchableOpacity>
        </View>
      </ScreenContainer>
    );
  }

  const status = getStockStatus(item);
  const statusConfig = {
    ok: { label: "庫存充足", color: colors.success },
    low: { label: "低庫存警告", color: colors.warning },
    out: { label: "庫存缺貨", color: colors.error },
  }[status];

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 頂部導航 */}
      <View style={[styles.navbar, { borderBottomColor: colors.border }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <IconSymbol name="chevron.left" size={22} color={colors.primary} />
          <Text style={[styles.backText, { color: colors.primary }]}>返回</Text>
        </Pressable>
        <Text style={[styles.navTitle, { color: colors.foreground }]} numberOfLines={1}>
          商品詳情
        </Text>
        <Pressable
          style={styles.editBtn}
          onPress={() => router.push({ pathname: "/item/form", params: { editId: item.id } })}
        >
          <IconSymbol name="pencil" size={20} color={colors.primary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 商品資訊卡 */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.infoHeader}>
            <Text style={[styles.itemName, { color: colors.foreground }]}>{item.name}</Text>
            <View style={[styles.statusBadge, { backgroundColor: statusConfig.color + "20" }]}>
              <Text style={[styles.statusText, { color: statusConfig.color }]}>
                {statusConfig.label}
              </Text>
            </View>
          </View>
          <Text style={[styles.categoryText, { color: colors.muted }]}>{item.category}</Text>

          {/* 庫存數量大字 */}
          <View style={styles.quantityBlock}>
            <Text style={[styles.bigQuantity, { color: statusConfig.color }]}>
              {item.quantity}
            </Text>
            <Text style={[styles.bigUnit, { color: colors.muted }]}>{item.unit}</Text>
          </View>

          {/* 詳細資訊 */}
          <View style={[styles.detailRow, { borderTopColor: colors.border }]}>
            <View style={styles.detailItem}>
              <Text style={[styles.detailLabel, { color: colors.muted }]}>低庫存門檻</Text>
              <Text style={[styles.detailValue, { color: colors.foreground }]}>
                {item.lowStockThreshold > 0 ? `${item.lowStockThreshold} ${item.unit}` : "未設定"}
              </Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={[styles.detailLabel, { color: colors.muted }]}>建立時間</Text>
              <Text style={[styles.detailValue, { color: colors.foreground }]}>
                {new Date(item.createdAt).toLocaleDateString("zh-TW")}
              </Text>
            </View>
          </View>

          {item.notes && (
            <View style={[styles.notesBlock, { borderTopColor: colors.border }]}>
              <Text style={[styles.detailLabel, { color: colors.muted }]}>備註</Text>
              <Text style={[styles.notesText, { color: colors.foreground }]}>{item.notes}</Text>
            </View>
          )}
        </View>

        {/* 調整庫存按鈕 */}
        <TouchableOpacity
          style={[styles.adjustBtn, { backgroundColor: colors.primary }]}
          onPress={() => setAdjustVisible(true)}
        >
          <IconSymbol name="tray.fill" size={20} color="#fff" />
          <Text style={styles.adjustBtnText}>調整庫存</Text>
        </TouchableOpacity>

        {/* 操作紀錄 */}
        <View style={[styles.historyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>最近操作紀錄</Text>
          {recentHistory.length === 0 ? (
            <Text style={[styles.noHistory, { color: colors.muted }]}>尚無操作紀錄</Text>
          ) : (
            recentHistory.map((record) => (
              <HistoryItem key={record.id} record={record} />
            ))
          )}
        </View>
      </ScrollView>

      <AdjustModal
        item={item}
        visible={adjustVisible}
        onClose={() => setAdjustVisible(false)}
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
  editBtn: {
    minWidth: 60,
    alignItems: "flex-end",
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 8,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  itemName: {
    fontSize: 22,
    fontWeight: "700",
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  categoryText: {
    fontSize: 14,
  },
  quantityBlock: {
    flexDirection: "row",
    alignItems: "baseline",
    marginVertical: 12,
  },
  bigQuantity: {
    fontSize: 56,
    fontWeight: "800",
    lineHeight: 64,
  },
  bigUnit: {
    fontSize: 20,
    marginLeft: 8,
  },
  detailRow: {
    flexDirection: "row",
    borderTopWidth: 0.5,
    paddingTop: 12,
    gap: 16,
  },
  detailItem: {
    flex: 1,
    gap: 4,
  },
  detailLabel: {
    fontSize: 12,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: "500",
  },
  notesBlock: {
    borderTopWidth: 0.5,
    paddingTop: 12,
    gap: 4,
  },
  notesText: {
    fontSize: 14,
    lineHeight: 20,
  },
  adjustBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
  },
  adjustBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  historyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  noHistory: {
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 16,
  },
  historyItem: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
  },
  historyIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  historyContent: {
    flex: 1,
    gap: 2,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  historyType: {
    fontSize: 14,
    fontWeight: "500",
  },
  historyChange: {
    fontSize: 15,
    fontWeight: "700",
  },
  historyNote: {
    fontSize: 12,
    flex: 1,
  },
  historyDate: {
    fontSize: 11,
  },
  historyQuantity: {
    fontSize: 11,
  },
  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  notFoundText: {
    fontSize: 16,
  },
  backLink: {
    fontSize: 16,
    fontWeight: "600",
  },
  // Modal
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 36,
    gap: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 8,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  modeSwitch: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  modeBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },
  label: {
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
  btnRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelBtn: {
    borderWidth: 1,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "600",
  },
  confirmText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
});
