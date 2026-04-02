import { View, Text, Pressable, ActivityIndicator, Linking, Platform } from "react-native";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ScreenContainer } from "@/components/screen-container";

export default function LoginScreen() {
  const { isAuthenticated, loading, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated && user) {
      router.replace("/teams");
    }
  }, [isAuthenticated, user, router]);

  const handleLogin = async () => {
    try {
      const apiUrl = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";
      const loginUrl = `${apiUrl}/auth/login`;

      if (Platform.OS === "web") {
        window.location.href = loginUrl;
      } else {
        await Linking.openURL(loginUrl);
      }
    } catch (error) {
      console.error("Login error:", error);
    }
  };

  if (loading) {
    return (
      <ScreenContainer className="items-center justify-center">
        <ActivityIndicator size="large" />
      </ScreenContainer>
    );
  }

  if (isAuthenticated) {
    return (
      <ScreenContainer className="items-center justify-center">
        <ActivityIndicator size="large" />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer className="items-center justify-center p-6 gap-8">
      <View className="items-center gap-2">
        <Text className="text-4xl font-bold text-foreground">庫存管家</Text>
        <Text className="text-base text-muted text-center">
          與團隊共同管理庫存
        </Text>
      </View>

      <View className="w-full max-w-sm gap-4">
        <Pressable
          className="bg-primary px-6 py-4 rounded-lg items-center active:opacity-80"
          onPress={handleLogin}
        >
          <Text className="text-background font-semibold text-base">
            使用 Manus 帳戶登入
          </Text>
        </Pressable>

        <Text className="text-xs text-muted text-center">
          登入後可建立或加入團隊，與隊友共同管理庫存
        </Text>
      </View>
    </ScreenContainer>
  );
}
