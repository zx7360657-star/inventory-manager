import { View, Text, Pressable, FlatList, ActivityIndicator, Modal, TextInput, Alert } from "react-native";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScreenContainer } from "@/components/screen-container";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

interface Team {
  id: number;
  name: string;
  description: string | null;
  role: "viewer" | "editor" | "admin";
  createdAt: Date;
}

export default function TeamsScreen() {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [teamDescription, setTeamDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const { data: teamsList, isLoading: isLoadingTeams } = trpc.teams.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const createTeamMutation = trpc.teams.create.useMutation({
    onSuccess: () => {
      setShowCreateModal(false);
      setTeamName("");
      setTeamDescription("");
      setIsCreating(false);
    },
    onError: (error) => {
      Alert.alert("建立失敗", error.message);
      setIsCreating(false);
    },
  });

  useEffect(() => {
    if (!isAuthenticated && !loading) {
      router.replace("/login");
    }
  }, [isAuthenticated, loading]);

  useEffect(() => {
    if (teamsList) {
      setTeams(teamsList as Team[]);
    }
  }, [teamsList]);

  const handleCreateTeam = async () => {
    if (!teamName.trim()) {
      Alert.alert("錯誤", "請輸入團隊名稱");
      return;
    }

    setIsCreating(true);
    await createTeamMutation.mutateAsync({
      name: teamName,
      description: teamDescription || undefined,
    });
  };

  const handleSelectTeam = (teamId: number) => {
    router.push({
      pathname: "/(tabs)",
      params: { teamId: teamId.toString() },
    });
  };

  if (loading || isLoadingTeams) {
    return (
      <ScreenContainer className="items-center justify-center">
        <ActivityIndicator size="large" />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer className="p-4">
      <View className="flex-row items-center justify-between mb-6">
        <Text className="text-3xl font-bold text-foreground">我的團隊</Text>
        <Pressable
          className="bg-primary px-4 py-2 rounded-lg"
          onPress={() => setShowCreateModal(true)}
        >
          <Text className="text-background font-semibold">+ 新建</Text>
        </Pressable>
      </View>

      {teams.length === 0 ? (
        <View className="flex-1 items-center justify-center gap-4">
          <Text className="text-lg text-muted">尚無團隊</Text>
          <Pressable
            className="bg-primary px-6 py-3 rounded-lg"
            onPress={() => setShowCreateModal(true)}
          >
            <Text className="text-background font-semibold">建立第一個團隊</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={teams}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleSelectTeam(item.id)}
              className="bg-surface rounded-lg p-4 mb-3 border border-border"
            >
              <View className="flex-row items-start justify-between">
                <View className="flex-1">
                  <Text className="text-lg font-semibold text-foreground">
                    {item.name}
                  </Text>
                  {item.description && (
                    <Text className="text-sm text-muted mt-1">
                      {item.description}
                    </Text>
                  )}
                  <Text className="text-xs text-muted mt-2">
                    角色: {item.role === "admin" ? "管理員" : item.role === "editor" ? "編輯者" : "檢視者"}
                  </Text>
                </View>
              </View>
            </Pressable>
          )}
          scrollEnabled={false}
        />
      )}

      <Modal
        visible={showCreateModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View className="flex-1 bg-black/50 items-center justify-center p-4">
          <View className="bg-background rounded-lg w-full max-w-sm p-6 gap-4">
            <Text className="text-2xl font-bold text-foreground">建立新團隊</Text>

            <View className="gap-2">
              <Text className="text-sm font-semibold text-foreground">團隊名稱</Text>
              <TextInput
                className="border border-border rounded-lg p-3 text-foreground"
                placeholder="輸入團隊名稱"
                placeholderTextColor="#9BA1A6"
                value={teamName}
                onChangeText={setTeamName}
                editable={!isCreating}
              />
            </View>

            <View className="gap-2">
              <Text className="text-sm font-semibold text-foreground">描述（選填）</Text>
              <TextInput
                className="border border-border rounded-lg p-3 text-foreground"
                placeholder="輸入團隊描述"
                placeholderTextColor="#9BA1A6"
                value={teamDescription}
                onChangeText={setTeamDescription}
                editable={!isCreating}
                multiline
              />
            </View>

            <View className="flex-row gap-3 mt-4">
              <Pressable
                className={cn(
                  "flex-1 py-3 rounded-lg items-center",
                  isCreating ? "bg-muted" : "bg-surface border border-border"
                )}
                onPress={() => setShowCreateModal(false)}
                disabled={isCreating}
              >
                <Text className="font-semibold text-foreground">取消</Text>
              </Pressable>
              <Pressable
                className={cn(
                  "flex-1 py-3 rounded-lg items-center",
                  isCreating ? "bg-primary opacity-50" : "bg-primary"
                )}
                onPress={handleCreateTeam}
                disabled={isCreating}
              >
                {isCreating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text className="font-semibold text-background">建立</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}
