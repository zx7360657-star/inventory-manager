import React, { useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useInventory } from "@/lib/inventory-context";
import { useColors } from "@/hooks/use-colors";
import { InventoryItem, getStockStatus } from "@/lib/types";

// ==================== 統計卡片 ====================
function StatCard({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: number | string;
  color: string;
  icon: string;
}) {
  const colors = useColors();
  return (
    <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.statIconBox, { backgroundColor: color + "18" }]}>
        <IconSymbol name={icon as any} size={22} color={color} />
      </View>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
    </View>
  );
}

// ==================== 低庫存警報卡片 ====================
function LowStockCard({ item }: { item: InventoryItem }) {
  const colors = useColors();
  const router = useRouter();
  const status = getStockStatus(item);
  const isOut = status === "out";
  const alertColor = isOut ? colors.error : colors.warning;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.alertCard,
        {
          backgroundColor: colors.surface,
          borderColor: alertColor,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      onPress={() => router.push({ pathname: "/item/[id]", params: { id: item.id } })}
    >
      <View style={[styles.alertIconBox, { backgroundColor: alertColor + "18" }]}>
        <IconSymbol name="exclamationmark.triangle.fill" size={18} color={alertColor} />
      </View>
      <View style={styles.alertContent}>
        <Text style={[styles.alertName, { color: colors.foreground }]} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={[styles.alertInfo, { color: colors.muted }]}>
          {item.category} · 剩餘 {item.quantity} {item.unit}
          {item.lowStockThreshold > 0 ? ` / 門檻 ${item.lowStockThreshold}` : ""}
        </Text>
      </View>
      <View style={[styles.alertBadge, { backgroundColor: alertColor + "18" }]}>
        <Text style={[styles.alertBadgeText, { color: alertColor }]}>
          {isOut ? "缺貨" : "低庫存"}
        </Text>
      </View>
    </Pressable>
  );
}

// ==================== 最近操作 ====================
function RecentActivity() {
  const colors = useColors();
  const router = useRouter();
  const { state } = useInventory();
  const recent = state.history.slice(0, 5);

  if (recent.length === 0) return null;

  return (
    <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>最近操作</Text>
        <TouchableOpacity onPress={() => router.push("/(tabs)/history")}>
          <Text style={[styles.seeAll, { color: colors.primary }]}>查看全部</Text>
        </TouchableOpacity>
      </View>
      {recent.map((r, idx) => {
        const isIn = r.quantityChange > 0;
        const isOut = r.quantityChange < 0;
        const iconColor = isIn ? colors.success : isOut ? colors.error : colors.warning;
        const date = new Date(r.createdAt);
        const timeStr = `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;

        return (
          <Pressable
            key={r.id}
            style={[
              styles.recentItem,
              idx < recent.length - 1 && { borderBottomWidth: 0.5, borderBottomColor: colors.border },
            ]}
            onPress={() => router.push({ pathname: "/item/[id]", params: { id: r.itemId } })}
          >
            <View style={[styles.recentDot, { backgroundColor: iconColor }]} />
            <View style={styles.recentContent}>
              <Text style={[styles.recentName, { color: colors.foreground }]} numberOfLines={1}>
                {r.itemName}
              </Text>
              <Text style={[styles.recentTime, { color: colors.muted }]}>{timeStr}</Text>
            </View>
            <Text style={[styles.recentChange, { color: iconColor }]}>
              {isIn ? "+" : ""}{r.quantityChange}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ==================== 主畫面 ====================
export default function DashboardScreen() {
  const colors = useColors();
  const router = useRouter();
  const { state, getLowStockItems, getTodayOperationCount } = useInventory();

  const lowStockItems = getLowStockItems();
  const outOfStockCount = useMemo(
    () => state.items.filter((i) => i.quantity <= 0).length,
    [state.items]
  );
  const todayCount = getTodayOperationCount();

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return "早安";
    if (h < 18) return "午安";
    return "晚安";
  }, []);

  return (
    <ScreenContainer containerClassName="bg-background">
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 頂部標題 */}
        <View style={styles.topHeader}>
          <View>
            <Text style={[styles.greeting, { color: colors.muted }]}>{greeting}，</Text>
            <Text style={[styles.appTitle, { color: colors.foreground }]}>庫存管家</Text>
          </View>
          <TouchableOpacity
            style={[styles.addFab, { backgroundColor: colors.primary }]}
            onPress={() => router.push("/item/form")}
          >
            <IconSymbol name="plus" size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* 統計卡片 */}
        <View style={styles.statsRow}>
          <StatCard
            label="總商品數"
            value={state.items.length}
            color={colors.primary}
            icon="cube.box.fill"
          />
          <StatCard
            label="低庫存"
            value={lowStockItems.length}
            color={lowStockItems.length > 0 ? colors.warning : colors.success}
            icon="exclamationmark.triangle.fill"
          />
          <StatCard
            label="今日異動"
            value={todayCount}
            color={colors.primary}
            icon="clock.arrow.circlepath"
          />
        </View>

        {/* 缺貨提示 */}
        {outOfStockCount > 0 && (
          <View style={[styles.outOfStockBanner, { backgroundColor: colors.error + "15", borderColor: colors.error }]}>
            <IconSymbol name="exclamationmark.triangle.fill" size={18} color={colors.error} />
            <Text style={[styles.outOfStockText, { color: colors.error }]}>
              有 {outOfStockCount} 件商品已缺貨，請盡快補貨！
            </Text>
          </View>
        )}

        {/* 低庫存警報 */}
        {lowStockItems.length > 0 ? (
          <View style={styles.alertSection}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                低庫存警報
              </Text>
              <View style={[styles.alertCount, { backgroundColor: colors.warning + "20" }]}>
                <Text style={[styles.alertCountText, { color: colors.warning }]}>
                  {lowStockItems.length}
                </Text>
              </View>
            </View>
            {lowStockItems.map((item) => (
              <LowStockCard key={item.id} item={item} />
            ))}
          </View>
        ) : state.items.length > 0 ? (
          <View style={[styles.allGoodBanner, { backgroundColor: colors.success + "12", borderColor: colors.success }]}>
            <IconSymbol name="checkmark" size={18} color={colors.success} />
            <Text style={[styles.allGoodText, { color: colors.success }]}>
              所有商品庫存充足
            </Text>
          </View>
        ) : null}

        {/* 最近操作 */}
        <RecentActivity />

        {/* 空狀態 */}
        {state.items.length === 0 && !state.isLoading && (
          <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <IconSymbol name="cube.box.fill" size={48} color={colors.border} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              開始管理您的庫存
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.muted }]}>
              新增商品後，即可在此查看庫存概覽與低庫存警報
            </Text>
            <TouchableOpacity
              style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
              onPress={() => router.push("/item/form")}
            >
              <IconSymbol name="plus" size={18} color="#fff" />
              <Text style={styles.emptyBtnText}>新增第一個商品</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 32,
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  greeting: {
    fontSize: 14,
  },
  appTitle: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  addFab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 6,
    alignItems: "center",
  },
  statIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
  },
  statLabel: {
    fontSize: 11,
    textAlign: "center",
  },
  outOfStockBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  outOfStockText: {
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  alertSection: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  seeAll: {
    fontSize: 14,
    fontWeight: "500",
  },
  alertCount: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  alertCountText: {
    fontSize: 13,
    fontWeight: "700",
  },
  alertCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 14,
  },
  alertIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  alertContent: {
    flex: 1,
    gap: 2,
  },
  alertName: {
    fontSize: 15,
    fontWeight: "600",
  },
  alertInfo: {
    fontSize: 12,
  },
  alertBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  alertBadgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  allGoodBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  allGoodText: {
    fontSize: 14,
    fontWeight: "500",
  },
  section: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 0,
  },
  recentItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  recentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  recentContent: {
    flex: 1,
    gap: 2,
  },
  recentName: {
    fontSize: 14,
    fontWeight: "500",
  },
  recentTime: {
    fontSize: 11,
  },
  recentChange: {
    fontSize: 15,
    fontWeight: "700",
  },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 32,
    alignItems: "center",
    gap: 12,
    marginTop: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 8,
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  emptyBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
});
