import { ThemedView } from "@/components/themed-view";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * OAuth Callback 頁面
 * 由於我們使用簡單帳號密碼登入，不需要 OAuth 流程
 * 此頁面保留以防未來需要 OAuth 功能
 */
export default function OAuthCallback() {
  const router = useRouter();

  useEffect(() => {
    // 直接重定向到首頁
    console.log("[OAuth] Callback page - redirecting to home...");
    setTimeout(() => {
      router.replace("/(tabs)");
    }, 500);
  }, [router]);

  return (
    <SafeAreaView className="flex-1" edges={["top", "bottom", "left", "right"]}>
      <ThemedView className="flex-1 items-center justify-center gap-4 p-5">
        <ActivityIndicator size="large" />
        <Text className="mt-4 text-base leading-6 text-center text-foreground">
          重定向中...
        </Text>
      </ThemedView>
    </SafeAreaView>
  );
}
