import React, { useState, useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, TouchableOpacity, FlatList, TextInput } from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useInventory } from "@/lib/inventory-context";
import { useColors } from "@/hooks/use-colors";
import {
  getItemTotalQuantity,
  getItemLowStockSpecs,
  getSpecStockStatus,
  InventoryItem,
} from "@/lib/types";

// ==================== 統計卡片 ====================
function StatCard({
  icon,
  label,
  value,
  color,
  onPress,
}: {
  icon: any;
  label: string;
  value: string | number;
  color: string;
  onPress?: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.statCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      onPress={onPress}
    >
      <View style={[styles.statIcon, { backgroundColor: color + "18" }]}>
        <IconSymbol name={icon} size={24} color={color} />
      </View>
      <View style={styles.statContent}>
        <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
        <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      </View>
    </Pressable>
  );
}

// ==================== 低庫存警報卡片 ====================
function LowStockCard({ item, spec }: { item: InventoryItem; spec: any }) {
  const colors = useColors();
  const router = useRouter();
  const status = getSpecStockStatus(spec);
  const statusColor = status === "out" ? colors.error : colors.warning;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.lowStockCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderLeftColor: statusColor,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      onPress={() => { setSelectedItem({ item, spec }); setShowStockModal(true); }}
    >
      <View style={styles.lowStockContent}>
        <Text style={[styles.lowStockName, { color: colors.foreground }]}>
          {item.name} - {spec.name}
        </Text>
        <Text style={[styles.lowStockQuantity, { color: statusColor }]}>
          {spec.quantity} {spec.unit}
          {spec.lowStockThreshold > 0 && ` / 門檻 ${spec.lowStockThreshold}`}
        </Text>
      </View>
      <View style={[styles.lowStockBadge, { backgroundColor: statusColor + "18" }]}>
        <Text style={[styles.lowStockBadgeText, { color: statusColor }]}>
          {status === "out" ? "缺貨" : "低庫存"}
        </Text>
      </View>
    </Pressable>
  );
}

// ==================== 主畫面 ====================
export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const { state } = useInventory();
  const [expandedLowStock, setExpandedLowStock] = useState(false);
  const [showStockModal, setShowStockModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{ item: InventoryItem; spec: any } | null>(null);
  const [stockQuantity, setStockQuantity] = useState("");
  const [stockReason, setStockReason] = useState("補貨");


  // 統計數據
  const stats = useMemo(() => {
    const totalItems = state.items.length;
    const totalQuantity = state.items.reduce((sum, item) => sum + getItemTotalQuantity(item), 0);
    const lowStockItems = state.items.filter((item) => getItemLowStockSpecs(item).length > 0);
    const outOfStockItems = state.items.filter((item) =>
      item.specs.some((spec) => spec.quantity <= 0)
    );
    const todayOps = state.history.filter(
      (r) => new Date(r.createdAt).toDateString() === new Date().toDateString()
    ).length;

    return {
      totalItems,
      totalQuantity,
      lowStockCount: lowStockItems.length,
      outOfStockCount: outOfStockItems.length,
      todayOps,
    };
  }, [state.items, state.history]);

  // 低庫存警報列表
  const allLowStockAlerts = useMemo(() => {
    const alerts: Array<{ item: InventoryItem; spec: any }> = [];
    for (const item of state.items) {
      const lowSpecs = getItemLowStockSpecs(item);
      for (const spec of lowSpecs) {
        alerts.push({ item, spec });
      }
    }
    // 按庫存量排序（最低的優先）
    return alerts.sort((a, b) => a.spec.quantity - b.spec.quantity);
  }, [state.items]);

  // 根據展開狀態決定顯示的警報
  const displayedLowStockAlerts = expandedLowStock ? allLowStockAlerts : allLowStockAlerts.slice(0, 5);
  const hasMoreAlerts = allLowStockAlerts.length > 5;

  // 最近操作紀錄
  const recentOps = useMemo(() => {
    return state.history.slice(0, 5);
  }, [state.history]);

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 頂部導航 */}
      <View style={[styles.navbar, { borderBottomColor: colors.border }]}>
        <Text style={[styles.navTitle, { color: colors.foreground }]}>庫存管家</Text>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push("/item/form")}
        >
          <IconSymbol name="plus" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 統計卡片 */}
        <View style={styles.statsGrid}>
          <StatCard
            icon="cube.box.fill"
            label="總商品數"
            value={stats.totalItems}
            color={colors.primary}
            onPress={() => router.push("/(tabs)/inventory")}
          />
          <StatCard
            icon="exclamationmark.triangle.fill"
            label="低庫存"
            value={stats.lowStockCount}
            color={colors.warning}
            onPress={() => router.push("/(tabs)/inventory")}
          />
          <StatCard
            icon="xmark.circle.fill"
            label="缺貨"
            value={stats.outOfStockCount}
            color={colors.error}
            onPress={() => router.push("/(tabs)/inventory")}
          />
          <StatCard
            icon="arrow.left.arrow.right.circle.fill"
            label="今日異動"
            value={stats.todayOps}
            color={colors.success}
            onPress={() => router.push("/(tabs)/history")}
          />
        </View>

        {/* 低庫存警報 */}
        {allLowStockAlerts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleRow}>
                <IconSymbol name="exclamationmark.triangle.fill" size={18} color={colors.warning} />
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                  低庫存警報
                </Text>
              </View>
              {hasMoreAlerts && (
                <Pressable onPress={() => setExpandedLowStock(!expandedLowStock)}>
                  <Text style={[styles.sectionLink, { color: colors.primary }]}>
                    {expandedLowStock ? "收起" : `查看全部 (${allLowStockAlerts.length})`}
                  </Text>
                </Pressable>
              )}
            </View>
            <FlatList
              data={displayedLowStockAlerts}
              keyExtractor={(item, idx) => `${item.item.id}_${item.spec.id}_${idx}`}
              scrollEnabled={false}
              renderItem={({ item }) => <LowStockCard item={item.item} spec={item.spec} />}
            />
          </View>
        )}

        {/* 最近操作 */}
        {recentOps.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <IconSymbol name="clock.fill" size={18} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                  最近操作
                </Text>
              </View>
              <Pressable onPress={() => router.push("/(tabs)/history")}>
                <Text style={[styles.sectionLink, { color: colors.primary }]}>查看全部</Text>
              </Pressable>
            </View>
            <View style={[styles.historyList, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {recentOps.map((record, idx) => {
                const isIn = record.quantityChange > 0;
                const isOut = record.quantityChange < 0;
                const iconColor = isIn ? colors.success : isOut ? colors.error : colors.warning;
                const iconName = isIn ? "arrow.up" : isOut ? "arrow.down" : "pencil";
                const typeLabel =
                  record.operationType === "in" ? "入庫" : record.operationType === "out" ? "出庫" : "調整";
                const date = new Date(record.createdAt);
                const dateStr = `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;

                return (
                  <View
                    key={record.id}
                    style={[
                      styles.historyItem,
                      { borderBottomColor: colors.border, borderBottomWidth: idx < recentOps.length - 1 ? 0.5 : 0 },
                    ]}
                  >
                    <View style={[styles.historyIcon, { backgroundColor: iconColor + "18" }]}>
                      <IconSymbol name={iconName} size={14} color={iconColor} />
                    </View>
                    <View style={styles.historyContent}>
                      <View style={styles.historyRow}>
                        <Text style={[styles.historyType, { color: colors.foreground }]}>
                          {record.itemName}
                          {record.specName && ` · ${record.specName}`}
                        </Text>
                        <Text style={[styles.historyChange, { color: iconColor }]}>
                          {isIn ? "+" : ""}{record.quantityChange}
                        </Text>
                      </View>
                      <View style={styles.historyRow}>
                        <Text style={[styles.historyMeta, { color: colors.muted }]}>
                          {typeLabel}
                        </Text>
                        <Text style={[styles.historyTime, { color: colors.muted }]}>{dateStr}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* 空狀態 */}
        {state.items.length === 0 && (
          <View style={styles.empty}>
            <IconSymbol name="cube.box.fill" size={56} color={colors.border} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>尚無商品</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              點擊下方按鈕新增您的第一個商品
            </Text>
          </View>
        )}
      </ScrollView>

      {/* 入庫操作面板 */}
      {showStockModal && selectedItem && (
        <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0, 0, 0, 0.5)' }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                入庫 - {selectedItem.item.name} ({selectedItem.spec.name})
              </Text>
              <Pressable onPress={() => setShowStockModal(false)}>
                <Text style={[styles.modalClose, { color: colors.muted }]}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { color: colors.foreground }]}>入庫數量</Text>
                <View style={[styles.inputBox, { borderColor: colors.border }]}>
                  <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    placeholder="輸入入庫數量"
                    placeholderTextColor={colors.muted}
                    keyboardType="number-pad"
                    value={stockQuantity}
                    onChangeText={setStockQuantity}
                  />
                  <Text style={[styles.inputUnit, { color: colors.muted }]}>
                    {selectedItem.spec.unit}
                  </Text>
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { color: colors.foreground }]}>入庫原因</Text>
                <View style={[styles.reasonBox, { borderColor: colors.border }]}>
                  {["補貨", "退貨", "盤點調整"].map((reason) => (
                    <Pressable
                      key={reason}
                      style={[
                        styles.reasonButton,
                        stockReason === reason && { backgroundColor: colors.primary },
                      ]}
                      onPress={() => setStockReason(reason)}
                    >
                      <Text
                        style={[
                          styles.reasonText,
                          {
                            color: stockReason === reason ? "#fff" : colors.foreground,
                          },
                        ]}
                      >
                        {reason}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.modalFooter}>
              <Pressable
                style={[styles.cancelButton, { borderColor: colors.border }]}
                onPress={() => setShowStockModal(false)}
              >
                <Text style={[styles.cancelButtonText, { color: colors.foreground }]}>取消</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmButton, { backgroundColor: colors.primary }]}
                onPress={() => {
                  if (stockQuantity && selectedItem) {
                    const { dispatch } = require("@/lib/inventory-context").useInventory();
                    dispatch({
                      type: "ADD_STOCK",
                      payload: {
                        itemId: selectedItem.item.id,
                        specId: selectedItem.spec.id,
                        quantity: parseInt(stockQuantity),
                        reason: stockReason,
                      },
                    });
                    setShowStockModal(false);
                    setStockQuantity("");
                    setStockReason("補貨");
                  }
                }}
              >
                <Text style={styles.confirmButtonText}>確認入庫</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  navbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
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
  scrollContent: {
    padding: 16,
    gap: 20,
    paddingBottom: 32,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  statCard: {
    width: "48%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statContent: {
    flex: 1,
    gap: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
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
    fontSize: 17,
    fontWeight: "700",
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: "600",
  },
  lowStockCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 12,
    marginBottom: 6,
  },
  lowStockContent: {
    flex: 1,
    gap: 4,
  },
  lowStockName: {
    fontSize: 14,
    fontWeight: "600",
  },
  lowStockQuantity: {
    fontSize: 13,
    fontWeight: "500",
  },
  lowStockBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  lowStockBadgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  historyList: {
    borderRadius: 12,
    borderWidth: 1,
  },
  historyItem: {
    flexDirection: "row",
    gap: 10,
    padding: 12,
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
    flex: 1,
  },
  historyChange: {
    fontSize: 14,
    fontWeight: "700",
  },
  historyMeta: {
    fontSize: 11,
  },
  historyTime: {
    fontSize: 11,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 8,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
  },
});
