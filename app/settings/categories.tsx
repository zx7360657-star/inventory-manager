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
import { loadCategories, deleteCategory } from "@/lib/category-storage";
import { useInventory } from "@/lib/inventory-context";

export default function CategoriesScreen() {
  const colors = useColors();
  const router = useRouter();
  const { state } = useInventory();
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  // 載入分類
  useEffect(() => {
    loadCategories().then(setCategories);
  }, []);

  // 過濾分類
  const filtered = categories.filter((cat) =>
    cat.toLowerCase().includes(search.toLowerCase())
  );

  // 檢查分類是否被使用
  const isCategoryInUse = (category: string): boolean => {
    return state.items.some((item) => item.category === category);
  };

  // 刪除分類
  const handleDelete = (category: string) => {
    if (isCategoryInUse(category)) {
      Alert.alert(
        "無法刪除",
        `分類「${category}」正在使用中，請先修改相關商品的分類。`
      );
      return;
    }

    Alert.alert("刪除分類", `確定要刪除「${category}」嗎？`, [
      { text: "取消", style: "cancel" },
      {
        text: "刪除",
        style: "destructive",
        onPress: async () => {
          await deleteCategory(category);
          setCategories(categories.filter((c) => c !== category));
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
          分類管理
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
          placeholder="搜尋分類..."
          placeholderTextColor={colors.muted}
          returnKeyType="done"
        />
        {search && (
          <Pressable onPress={() => setSearch("")}>
            <IconSymbol name="xmark.circle.fill" size={16} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {/* 分類列表 */}
      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            {categories.length === 0 ? "尚無分類" : "沒有符合的分類"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: category }) => {
            const inUse = isCategoryInUse(category);
            const itemCount = state.items.filter(
              (i) => i.category === category
            ).length;

            return (
              <View
                style={[
                  styles.categoryCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: inUse ? 1 : 0.6,
                  },
                ]}
              >
                <View style={styles.categoryInfo}>
                  <Text style={[styles.categoryName, { color: colors.foreground }]}>
                    {category}
                  </Text>
                  <Text style={[styles.categoryCount, { color: colors.muted }]}>
                    {itemCount} 個商品
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleDelete(category)}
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
  categoryCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  categoryInfo: {
    flex: 1,
    gap: 2,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: "600",
  },
  categoryCount: {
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
