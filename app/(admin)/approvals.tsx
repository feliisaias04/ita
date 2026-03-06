import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Alert, ActivityIndicator, Platform, RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

const CAT_LABELS: Record<string, string> = {
  docente_investigador: "Docente/Investigador",
  estudante: "Estudante",
  prelector: "Prelector",
  outros: "Outros",
};

interface User {
  id: string; name: string; email: string; role: string;
  category: string; academic_degree: string; institution: string;
  affiliation_type: string; status: string; created_at: string;
}

export default function ApprovalsScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const [refreshing, setRefreshing] = useState(false);

  const { data: allUsers = [], isLoading, refetch } = useQuery<User[]>({
    queryKey: ["/api/users"],
    refetchInterval: 30000,
  });

  const filtered = allUsers.filter(u => u.status === filter && u.role === "participant");

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PUT", `/api/users/${id}/status`, { status });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/users"] });
      qc.invalidateQueries({ queryKey: ["/api/stats"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    onError: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  });

  const handleApprove = (user: User) => {
    Alert.alert(
      "Aprovar Conta",
      `Aprovar a conta de ${user.name}?`,
      [
        { text: "Cancelar" },
        { text: "Aprovar", onPress: () => updateStatus.mutate({ id: user.id, status: "approved" }) },
      ]
    );
  };

  const handleReject = (user: User) => {
    Alert.alert(
      "Rejeitar Conta",
      `Rejeitar a conta de ${user.name}?`,
      [
        { text: "Cancelar" },
        { text: "Rejeitar", style: "destructive", onPress: () => updateStatus.mutate({ id: user.id, status: "rejected" }) },
      ]
    );
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Aprovações</Text>
      </View>

      <View style={styles.filterRow}>
        {(["pending", "approved", "rejected"] as const).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f === "pending" ? "Pendentes" : f === "approved" ? "Aprovados" : "Rejeitados"}
            </Text>
            <View style={[styles.filterBadge, filter === f && styles.filterBadgeActive]}>
              <Text style={[styles.filterBadgeText, filter === f && styles.filterBadgeTextActive]}>
                {allUsers.filter(u => u.status === f && u.role === "participant").length}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="checkmark-circle-outline" size={64} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>Sem {filter === "pending" ? "pendentes" : filter === "approved" ? "aprovados" : "rejeitados"}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.userCard}>
              <View style={styles.userHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName}>{item.name}</Text>
                  <Text style={styles.userEmail}>{item.email}</Text>
                </View>
                <Text style={styles.dateText}>{new Date(item.created_at).toLocaleDateString("pt-AO")}</Text>
              </View>
              <View style={styles.userDetails}>
                <DetailChip icon="school-outline" value={item.academic_degree} />
                <DetailChip icon="person-outline" value={CAT_LABELS[item.category] || item.category} />
                <DetailChip icon="business-outline" value={item.affiliation_type} />
              </View>
              <Text style={styles.institution}>{item.institution}</Text>
              {filter === "pending" && (
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.rejectBtn}
                    onPress={() => handleReject(item)}
                    disabled={updateStatus.isPending}
                  >
                    <Ionicons name="close" size={18} color={Colors.danger} />
                    <Text style={styles.rejectText}>Rejeitar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.approveBtn}
                    onPress={() => handleApprove(item)}
                    disabled={updateStatus.isPending}
                  >
                    {updateStatus.isPending ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <>
                        <Ionicons name="checkmark" size={18} color="#fff" />
                        <Text style={styles.approveText}>Aprovar</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        />
      )}
    </View>
  );
}

function DetailChip({ icon, value }: { icon: string; value: string }) {
  return (
    <View style={styles.chip}>
      <Ionicons name={icon as "school-outline"} size={12} color={Colors.textMuted} />
      <Text style={styles.chipText}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingVertical: 16 },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text },
  filterRow: { flexDirection: "row", paddingHorizontal: 20, marginBottom: 16, gap: 8 },
  filterBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.surface, borderRadius: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: Colors.border, gap: 6,
  },
  filterBtnActive: { backgroundColor: Colors.accent + "22", borderColor: Colors.accent },
  filterText: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  filterTextActive: { color: Colors.accent, fontFamily: "Inter_600SemiBold" },
  filterBadge: {
    backgroundColor: Colors.border, borderRadius: 10,
    paddingHorizontal: 6, paddingVertical: 2,
  },
  filterBadgeActive: { backgroundColor: Colors.accent },
  filterBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.textMuted },
  filterBadgeTextActive: { color: "#fff" },
  list: { paddingHorizontal: 20 },
  emptyState: { alignItems: "center", marginTop: 60 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 16, textAlign: "center" },
  userCard: {
    backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder,
    padding: 16, marginBottom: 12,
  },
  userHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.accent + "22", alignItems: "center", justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.accent },
  userName: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.text },
  userEmail: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  dateText: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textMuted },
  userDetails: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: Colors.surface, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 4,
  },
  chipText: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  institution: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted, marginBottom: 12 },
  actionRow: { flexDirection: "row", gap: 10 },
  rejectBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.danger + "15", borderRadius: 12, paddingVertical: 10, gap: 6,
    borderWidth: 1, borderColor: Colors.danger + "40",
  },
  rejectText: { color: Colors.danger, fontFamily: "Inter_600SemiBold", fontSize: 14 },
  approveBtn: {
    flex: 1.5, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.success, borderRadius: 12, paddingVertical: 10, gap: 6,
  },
  approveText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 14 },
});
