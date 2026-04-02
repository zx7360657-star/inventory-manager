import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  Alert,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { loadUnits, deleteUnit } from "@/lib/unit-storage";
import { useInventory } from "@/lib/inventory-context";

export default function UnitsScreen() {
  const colors = useColors();
  const router = useRouter();
  const { state } = useInventory();
  const [units, setUnits] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  // 載入單位
  useEffect(() => {
    loadUnits().then(setUnits);
  }, []);

  // 過濾單位
  const filtered = units.filter((unit) =>
    unit.toLowerCase().includes(search.toLowerCase())
  );

  // 檢查單位是否被使用
  const isUnitInUse = (unit: string): boolean => {
    return state.items.some((item) =>
      item.specs.some((spec) => spec.unit === unit)
    );
  };

  // 刪除單位
  const handleDelete = (unit: string) => {
    if (isUnitInUse(unit)) {
      Alert.alert(
        "無法刪除",
        `單位「${unit}」正在使用中，請先修改相關商品的單位。`
      );
      return;
    }

    Alert.alert("刪除單位", `確定要刪除「${unit}」嗎？`, [
      { text: "取消", style: "cancel" },
      {
        text: "刪除",
        style: "destructive",
        onPress: async () => {
          await deleteUnit(unit);
          setUnits(units.filter((u) => u !== unit));
        },
      },
    ]);
  };

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* 頂部導航 */}
      <View style={[styles.navbar, { borderBottomColor: colors.border }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <IconSymbol name="chevron.left" size={22} color={colors.primary} />
        </Pressable>
        <Text style={[styles.navTitle, { color: colors.foreground }]}>
          單位管理
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* 搜尋欄 */}
      <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <IconSymbol name="magnifyingglass" size={16} color={colors.muted} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          value={search}
          onChangeText={setSearch}
          placeholder="搜尋單位..."
          placeholderTextColor={colors.muted}
          returnKeyType="done"
        />
        {search && (
          <Pressable onPress={() => setSearch("")}>
            <IconSymbol name="xmark.circle.fill" size={16} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {/* 單位列表 */}
      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            {units.length === 0 ? "尚無單位" : "沒有符合的單位"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: unit }) => {
            const inUse = isUnitInUse(unit);
            const specCount = state.items.reduce(
              (sum, item) =>
                sum + item.specs.filter((s) => s.unit === unit).length,
              0
            );

            return (
              <View
                style={[
                  styles.unitCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: inUse ? 1 : 0.6,
                  },
                ]}
              >
                <View style={styles.unitInfo}>
                  <Text style={[styles.unitName, { color: colors.foreground }]}>
                    {unit}
                  </Text>
                  <Text style={[styles.unitCount, { color: colors.muted }]}>
                    {specCount} 個規格使用
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleDelete(unit)}
                  disabled={inUse}
                >
                  <IconSymbol
                    name="trash"
                    size={18}
                    color={inUse ? colors.border : colors.error}
                  />
                </Pressable>
              </View>
            );
          }}
        />
      )}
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
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  unitCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  unitInfo: {
    flex: 1,
    gap: 2,
  },
  unitName: {
    fontSize: 15,
    fontWeight: "600",
  },
  unitCount: {
    fontSize: 12,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 14,
  },
});
