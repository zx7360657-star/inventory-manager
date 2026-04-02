import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useInventory } from "@/lib/inventory-context";
import { useColors } from "@/hooks/use-colors";
import { HistoryRecord } from "@/lib/types";

type FilterType = "all" | "in" | "out" | "adjust";

const FILTER_OPTIONS: { key: FilterType; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "in", label: "入庫" },
  { key: "out", label: "出庫" },
  { key: "adjust", label: "調整" },
];

function RecordCard({ record, onDelete }: { record: HistoryRecord; onDelete: (id: string) => void }) {
  const colors = useColors();
  const router = useRouter();

  const isIn = record.quantityChange > 0;
  const isOut = record.quantityChange < 0;
  const iconColor = isIn ? colors.success : isOut ? colors.error : colors.warning;
  const iconName = isIn ? "arrow.up" : isOut ? "arrow.down" : "pencil";

  const typeLabel =
    record.operationType === "in" ? "入庫" : record.operationType === "out" ? "出庫" : "調整";

  const date = new Date(record.createdAt);
  const dateStr = `${date.getFullYear()}/${(date.getMonth() + 1).toString().padStart(2, "0")}/${date.getDate().toString().padStart(2, "0")}`;
  const timeStr = `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;

  const handleDelete = () => {
    Alert.alert(
      "刪除紀錄",
      `確定要刪除「${record.itemName}」的操作紀錄嗎？`,
      [
        { text: "取消", onPress: () => {}, style: "cancel" },
        {
          text: "刪除",
          onPress: () => onDelete(record.id),
          style: "destructive",
        },
      ]
    );
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Pressable
        style={{ flex: 1 }}
        onPress={() =>
          router.push({ pathname: "/item/[id]", params: { id: record.itemId } })
        }
      >
        <View style={[styles.iconBox, { backgroundColor: iconColor + "18" }]}>
          <IconSymbol name={iconName} size={20} color={iconColor} />
        </View>
        <View style={styles.content}>
          <View style={styles.topRow}>
            <Text style={[styles.itemName, { color: colors.foreground }]} numberOfLines={1}>
              {record.itemName}
            </Text>
            <Text style={[styles.change, { color: iconColor }]}>
              {isIn ? "+" : ""}{record.quantityChange}
            </Text>
          </View>
          <View style={styles.bottomRow}>
            <View style={[styles.typeBadge, { backgroundColor: iconColor + "18" }]}>
              <Text style={[styles.typeText, { color: iconColor }]}>{typeLabel}</Text>
            </View>
            <Text style={[styles.stockChange, { color: colors.muted }]}>
              {record.quantityBefore} → {record.quantityAfter}
            </Text>
            {record.notes && (
              <Text style={[styles.notes, { color: colors.muted }]} numberOfLines={1}>
                · {record.notes}
              </Text>
            )}
          </View>
          <Text style={[styles.dateTime, { color: colors.muted }]}>
            {dateStr} {timeStr}
          </Text>
        </View>
      </Pressable>
      <Pressable
        style={({ pressed }) => [
          styles.deleteBtn,
          { opacity: pressed ? 0.7 : 1 },
        ]}
        onPress={handleDelete}
      >
        <IconSymbol name="trash.fill" size={18} color={colors.error} />
      </Pressable>
    </View>
  );
}

// 將紀錄按日期分組
function groupByDate(records: HistoryRecord[]): { date: string; data: HistoryRecord[] }[] {
  const map = new Map<string, HistoryRecord[]>();
  for (const r of records) {
    const d = new Date(r.createdAt);
    const key = `${d.getFullYear()}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getDate().toString().padStart(2, "0")}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }
  return Array.from(map.entries()).map(([date, data]) => ({ date, data }));
}

export default function HistoryScreen() {
  const colors = useColors();
  const { state } = useInventory();
  const [filter, setFilter] = useState<FilterType>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return state.history;
    return state.history.filter((r) => r.operationType === filter);
  }, [state.history, filter]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  // 今日統計
  const todayStr = new Date().toDateString();
  const todayIn = state.history.filter(
    (r) => new Date(r.createdAt).toDateString() === todayStr && r.operationType === "in"
  ).length;
  const todayOut = state.history.filter(
    (r) => new Date(r.createdAt).toDateString() === todayStr && r.operationType === "out"
  ).length;

  type ListItem =
    | { type: "header"; date: string; key: string }
    | { type: "record"; record: HistoryRecord; key: string };

  const flatData: ListItem[] = useMemo(() => {
    const items: ListItem[] = [];
    for (const group of grouped) {
      items.push({ type: "header", date: group.date, key: `h_${group.date}` });
      for (const r of group.data) {
        items.push({ type: "record", record: r, key: r.id });
      }
    }
    return items;
  }, [grouped]);

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 標題列 */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>操作紀錄</Text>
        <Text style={[styles.headerCount, { color: colors.muted }]}>
          共 {state.history.length} 筆
        </Text>
      </View>

      {/* 今日統計 */}
      <View style={[styles.todayRow, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={styles.todayStat}>
          <Text style={[styles.todayNum, { color: colors.success }]}>{todayIn}</Text>
          <Text style={[styles.todayLabel, { color: colors.muted }]}>今日入庫</Text>
        </View>
        <View style={[styles.todayDivider, { backgroundColor: colors.border }]} />
        <View style={styles.todayStat}>
          <Text style={[styles.todayNum, { color: colors.error }]}>{todayOut}</Text>
          <Text style={[styles.todayLabel, { color: colors.muted }]}>今日出庫</Text>
        </View>
        <View style={[styles.todayDivider, { backgroundColor: colors.border }]} />
        <View style={styles.todayStat}>
          <Text style={[styles.todayNum, { color: colors.primary }]}>{todayIn + todayOut}</Text>
          <Text style={[styles.todayLabel, { color: colors.muted }]}>今日合計</Text>
        </View>
      </View>

      {/* 篩選 Chip */}
      <View style={styles.filterRow}>
        {FILTER_OPTIONS.map((opt) => (
          <Pressable
            key={opt.key}
            style={[
              styles.filterChip,
              {
                backgroundColor: filter === opt.key ? colors.primary : colors.surface,
                borderColor: filter === opt.key ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setFilter(opt.key)}
          >
            <Text
              style={[
                styles.filterText,
                { color: filter === opt.key ? "#fff" : colors.muted },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* 紀錄列表 */}
      {state.isLoading ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: colors.muted }]}>載入中...</Text>
        </View>
      ) : flatData.length === 0 ? (
        <View style={styles.empty}>
          <IconSymbol name="clock.arrow.circlepath" size={56} color={colors.border} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>尚無操作紀錄</Text>
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            對商品進行入庫、出庫或調整後，紀錄將顯示在此
          </Text>
        </View>
      ) : (
        <FlatList
          data={flatData}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            if (item.type === "header") {
              return (
                <View style={styles.dateHeader}>
                  <Text style={[styles.dateHeaderText, { color: colors.muted }]}>
                    {item.date}
                  </Text>
                  <View style={[styles.dateLine, { backgroundColor: colors.border }]} />
                </View>
              );
            }
            return (
              <RecordCard
                key={item.key}
                record={item.record}
                onDelete={(id) => {
                  // TODO: 實作刪除操作紀錄功能
                  console.log("Delete record:", id);
                }}
              />
            );
          }}
        />
      )}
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
  headerCount: {
    fontSize: 14,
  },
  todayRow: {
    flexDirection: "row",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 0.5,
  },
  todayStat: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  todayNum: {
    fontSize: 22,
    fontWeight: "700",
  },
  todayLabel: {
    fontSize: 11,
  },
  todayDivider: {
    width: 1,
    marginVertical: 4,
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 13,
    fontWeight: "500",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 8,
  },
  dateHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
    marginTop: 4,
  },
  dateHeaderText: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  dateLine: {
    flex: 1,
    height: 0.5,
  },
  card: {
    flexDirection: "row",
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    alignItems: "flex-start",
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  content: {
    flex: 1,
    gap: 4,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  itemName: {
    fontSize: 15,
    fontWeight: "600",
    flex: 1,
  },
  change: {
    fontSize: 17,
    fontWeight: "700",
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  stockChange: {
    fontSize: 12,
  },
  notes: {
    fontSize: 12,
    flex: 1,
  },
  dateTime: {
    fontSize: 11,
    marginTop: 2,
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
  deleteBtn: {
    padding: 8,
    justifyContent: "center",
    alignItems: "center",
  },
});
