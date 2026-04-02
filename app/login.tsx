import { View, Text, Pressable, ActivityIndicator, TextInput, Alert, StyleSheet } from "react-native";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScreenContainer } from "@/components/screen-container";
import { useColors } from "@/hooks/use-colors";

export default function LoginScreen() {
  const { isAuthenticated, loading, user, login } = useAuth();
  const router = useRouter();
  const colors = useColors();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      router.replace("/teams");
    }
  }, [isAuthenticated, user, router]);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert("錯誤", "請輸入帳號和密碼");
      return;
    }

    setIsLoggingIn(true);
    try {
      const success = await login(username, password);
      if (!success) {
        Alert.alert("登入失敗", "帳號或密碼錯誤");
      }
    } catch (error) {
      console.error("Login error:", error);
      Alert.alert("登入失敗", "請稍後再試");
    } finally {
      setIsLoggingIn(false);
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
        {/* 帳號輸入框 */}
        <View>
          <Text className="text-sm font-semibold text-foreground mb-2">帳號</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.foreground,
              },
            ]}
            placeholder="柏氏實業有限公司"
            placeholderTextColor={colors.muted}
            value={username}
            onChangeText={setUsername}
            editable={!isLoggingIn}
          />
        </View>

        {/* 密碼輸入框 */}
        <View>
          <Text className="text-sm font-semibold text-foreground mb-2">密碼</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.foreground,
              },
            ]}
            placeholder="電話號碼"
            placeholderTextColor={colors.muted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            editable={!isLoggingIn}
          />
        </View>

        {/* 登入按鈕 */}
        <Pressable
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.primary,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
          onPress={handleLogin}
          disabled={isLoggingIn}
        >
          {isLoggingIn ? (
            <ActivityIndicator color={colors.background} />
          ) : (
            <Text className="text-background font-semibold text-base">登入</Text>
          )}
        </Pressable>

        <Text className="text-xs text-muted text-center">
          使用公司帳號登入，與隊友共同管理庫存
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  button: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});
