import React from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Platform, RefreshControl, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

interface User { id: string; name: string; email: string; role: string; category: string; status: string; affiliation_type: string; created_at: string; }
interface Submission { id: string; title: string; status: string; user_name: string; created_at: string; }
interface CheckIn { id: string; user_name: string; checked_in_at: string; }

export default function AdminDashboard() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const [refreshing, setRefreshing] = React.useState(false);

  const { data: users = [], refetch: refetchUsers } = useQuery<User[]>({ queryKey: ["/api/users"], refetchInterval: 60000 });
  const { data: submissions = [], refetch: refetchSubs } = useQuery<Submission[]>({ queryKey: ["/api/submissions"], refetchInterval: 60000 });
  const { data: checkins = [], refetch: refetchCheckins } = useQuery<CheckIn[]>({ queryKey: ["/api/checkins"], refetchInterval: 60000 });
  const { data: stats = [] } = useQuery<{ category: string; affiliation_type: string; count: string }[]>({ queryKey: ["/api/stats"] });

  const pending = users.filter(u => u.status === "pending");
  const approved = users.filter(u => u.status === "approved");
  const pendingSubs = submissions.filter(s => s.status === "pending");

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchUsers(), refetchSubs(), refetchCheckins()]);
    setRefreshing(false);
  };

  const handleLogout = async () => {
    Alert.alert("Terminar Sessão", "Tem a certeza?", [
      { text: "Cancelar" },
      { text: "Sair", style: "destructive", onPress: async () => { await logout(); router.replace("/(auth)/login"); } },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16), paddingBottom: insets.bottom + 100 },
      ]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.pageTitle}>Painel Admin</Text>
          <Text style={styles.pageSub}>{user?.name}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={22} color={Colors.danger} />
        </TouchableOpacity>
      </View>

      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        <StatCard icon="people-outline" label="Aprovados" value={approved.length} color={Colors.success} />
        <StatCard icon="time-outline" label="Pendentes" value={pending.length} color={Colors.warning} onPress={() => router.push("/(admin)/approvals")} />
        <StatCard icon="document-text-outline" label="Submissões" value={submissions.length} color={Colors.primary} />
        <StatCard icon="checkmark-circle-outline" label="Check-ins" value={checkins.length} color={Colors.accent} />
      </View>

      {/* Pending Approvals Quick Action */}
      {pending.length > 0 && (
        <TouchableOpacity
          style={styles.alertCard}
          onPress={() => router.push("/(admin)/approvals")}
          activeOpacity={0.85}
        >
          <View style={styles.alertIcon}>
            <Ionicons name="person-add" size={22} color={Colors.warning} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.alertTitle}>{pending.length} aprovação(ões) pendente(s)</Text>
            <Text style={styles.alertDesc}>Toque para gerir os pedidos de registo</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
        </TouchableOpacity>
      )}

      {/* Pending Submissions */}
      {pendingSubs.length > 0 && (
        <View style={styles.alertCard}>
          <View style={[styles.alertIcon, { backgroundColor: Colors.primary + "22" }]}>
            <Ionicons name="document-text" size={22} color={Colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.alertTitle}>{pendingSubs.length} submissão(ões) para rever</Text>
            <Text style={styles.alertDesc}>Submissões aguardando análise</Text>
          </View>
        </View>
      )}

      {/* Participant Stats Table */}
      <Text style={styles.sectionTitle}>Participantes por Categoria</Text>
      <View style={styles.tableCard}>
        <View style={styles.tableHeader}>
          <View style={{ flex: 1.4 }} />
          <Text style={styles.thText}>URNM</Text>
          <Text style={styles.thText}>Externo</Text>
        </View>
        {[
          { label: "Docentes/Invest.", key: "docente_investigador" },
          { label: "Estudantes", key: "estudante" },
          { label: "Outros", key: "outros" },
          { label: "Prelectores", key: "prelector" },
        ].map((row, i) => {
          const urnm = stats.find(s => s.category === row.key && s.affiliation_type === "URNM")?.count || "0";
          const ext = stats.find(s => s.category === row.key && s.affiliation_type === "externo")?.count || "0";
          return (
            <View key={row.key} style={[styles.tableRow, i % 2 === 0 && styles.tableRowAlt]}>
              <Text style={styles.tdLabel}>{row.label}</Text>
              <Text style={styles.tdValue}>{urnm}</Text>
              <Text style={styles.tdValue}>{ext}</Text>
            </View>
          );
        })}
      </View>

      {/* Recent Check-ins */}
      <Text style={styles.sectionTitle}>Check-ins Recentes</Text>
      {checkins.length === 0 ? (
        <Text style={styles.emptyText}>Nenhum check-in ainda</Text>
      ) : (
        checkins.slice(0, 5).map((c) => (
          <View key={c.id} style={styles.recentRow}>
            <View style={styles.recentIcon}>
              <Ionicons name="checkmark" size={16} color={Colors.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.recentName}>{c.user_name}</Text>
              <Text style={styles.recentTime}>{new Date(c.checked_in_at).toLocaleString("pt-AO")}</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function StatCard({ icon, label, value, color, onPress }: { icon: string; label: string; value: number; color: string; onPress?: () => void }) {
  return (
    <TouchableOpacity style={styles.statCard} onPress={onPress} activeOpacity={onPress ? 0.8 : 1}>
      <LinearGradient colors={["#0C1829", "#050D1A"]} style={styles.statCardInner}>
        <View style={[styles.statIcon, { backgroundColor: color + "22" }]}>
          <Ionicons name={icon as "people-outline"} size={22} color={color} />
        </View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text },
  pageSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  logoutBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 20 },
  statCard: { flex: 1, minWidth: "44%" },
  statCardInner: {
    borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: Colors.cardBorder, alignItems: "flex-start",
  },
  statIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  statValue: { fontSize: 32, fontFamily: "Inter_700Bold", color: Colors.text },
  statLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 4 },
  alertCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "rgba(245,158,11,0.08)", borderRadius: 16,
    borderWidth: 1, borderColor: "rgba(245,158,11,0.25)",
    padding: 16, marginBottom: 12, gap: 12,
  },
  alertIcon: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: Colors.warning + "22", alignItems: "center", justifyContent: "center",
  },
  alertTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text },
  alertDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 2 },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 12, marginTop: 8 },
  tableCard: {
    backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 20, overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row", paddingVertical: 10, paddingHorizontal: 14,
    backgroundColor: Colors.surface, alignItems: "center",
  },
  thText: { flex: 1, fontSize: 12, fontFamily: "Inter_700Bold", color: Colors.accent, textAlign: "center" },
  tableRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, paddingHorizontal: 14 },
  tableRowAlt: { backgroundColor: "rgba(255,255,255,0.02)" },
  tdLabel: { flex: 1.4, fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  tdValue: { flex: 1, fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text, textAlign: "center" },
  recentRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.card, borderRadius: 12,
    padding: 12, marginBottom: 8, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  recentIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.success + "22", alignItems: "center", justifyContent: "center",
  },
  recentName: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.text },
  recentTime: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted, marginTop: 2 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textMuted, textAlign: "center", paddingVertical: 20 },
});
