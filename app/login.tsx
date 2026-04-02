import { View, Text, Pressable, ActivityIndicator, TextInput, Alert, StyleSheet } from "react-native";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScreenContainer } from "@/components/screen-container";
import { useColors } from "@/hooks/use-colors";
import { IconSymbol } from "@/components/ui/icon-symbol";

const COMPANY_NAME = "柏氏實業有限公司";

export default function LoginScreen() {
  const { isAuthenticated, loading, user } = useAuth();
  const router = useRouter();
  const colors = useColors();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      // 登入成功後直接進入庫存管理首頁
      router.replace("/(tabs)");
    }
  }, [isAuthenticated, user, router]);

  const handleLogin = async () => {
    if (!password.trim()) {
      Alert.alert("錯誤", "請輸入密碼");
      return;
    }

    setIsLoggingIn(true);
    try {
      const { login } = require("@/hooks/use-auth");
      // 由於 useAuth 已經提供 login 方法，這裡直接調用
      // 但需要通過 context 或其他方式傳遞
      // 暫時使用 API 直接調用
      const Api = require("@/lib/_core/api");
      const response = await Api.login(COMPANY_NAME, password);
      
      if (!response) {
        Alert.alert("登入失敗", "密碼錯誤");
        setPassword("");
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
        {/* 帳號顯示（固定，不可編輯） */}
        <View>
          <Text className="text-sm font-semibold text-foreground mb-2">帳號</Text>
          <View
            style={[
              styles.accountDisplay,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={{ color: colors.foreground, fontSize: 16 }}>
              {COMPANY_NAME}
            </Text>
          </View>
        </View>

        {/* 密碼輸入框 */}
        <View>
          <Text className="text-sm font-semibold text-foreground mb-2">密碼</Text>
          <View
            style={[
              styles.passwordContainer,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <TextInput
              style={[
                styles.passwordInput,
                {
                  color: colors.foreground,
                },
              ]}
              placeholder="輸入密碼"
              placeholderTextColor={colors.muted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              editable={!isLoggingIn}
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />
            <Pressable
              style={({ pressed }) => [
                styles.toggleButton,
                { opacity: pressed ? 0.6 : 1 },
              ]}
              onPress={() => setShowPassword(!showPassword)}
            >
              <IconSymbol
                name={showPassword ? "eye.fill" : "eye.slash.fill"}
                size={20}
                color={colors.muted}
              />
            </Pressable>
          </View>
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
  accountDisplay: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "center",
  },
  passwordContainer: {
    borderWidth: 1,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  passwordInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 10,
  },
  toggleButton: {
    padding: 8,
  },
  button: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});
