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
import Colors from "@/constants/colors";

interface User { id: string; name: string; category: string; status: string; }
interface CheckIn { id: string; user_name: string; checked_in_at: string; }

export default function SupervisorDashboard() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const [refreshing, setRefreshing] = React.useState(false);

  const { data: users = [], refetch: refetchUsers } = useQuery<User[]>({ queryKey: ["/api/users"], refetchInterval: 60000 });
  const { data: checkins = [], refetch: refetchCheckins } = useQuery<CheckIn[]>({ queryKey: ["/api/checkins"], refetchInterval: 30000 });

  const approved = users.filter(u => u.status === "approved");

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchUsers(), refetchCheckins()]);
    setRefreshing(false);
  };

  const handleLogout = async () => {
    Alert.alert("Terminar Sessão", "Tem a certeza?", [
      { text: "Cancelar" },
      { text: "Sair", style: "destructive", onPress: async () => { await logout(); router.replace("/(auth)/login"); } },
    ]);
  };

  const attendanceRate = approved.length > 0 ? Math.round((checkins.length / approved.length) * 100) : 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16), paddingBottom: insets.bottom + 100 },
      ]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.success} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.pageTitle}>Supervisor</Text>
          <Text style={styles.pageSub}>{user?.name}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={22} color={Colors.danger} />
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.statsGrid}>
        <StatCard icon="people-outline" label="Aprovados" value={approved.length} color={Colors.success} />
        <StatCard icon="checkmark-circle-outline" label="Check-ins" value={checkins.length} color={Colors.primary} />
        <StatCard icon="analytics-outline" label="Presença" value={`${attendanceRate}%`} color={Colors.accent} />
        <StatCard icon="time-outline" label="Por chegar" value={Math.max(0, approved.length - checkins.length)} color={Colors.warning} />
      </View>

      {/* Attendance Bar */}
      <View style={styles.attendanceCard}>
        <View style={styles.attendanceHeader}>
          <Text style={styles.attendanceTitle}>Taxa de Presença</Text>
          <Text style={styles.attendancePercent}>{attendanceRate}%</Text>
        </View>
        <View style={styles.attendanceBar}>
          <View style={[styles.attendanceFill, { width: `${attendanceRate}%` }]} />
        </View>
        <Text style={styles.attendanceDetail}>{checkins.length} de {approved.length} participantes presentes</Text>
      </View>

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>Ações Rápidas</Text>
      <View style={styles.actionsGrid}>
        <TouchableOpacity style={styles.actionCard} onPress={() => router.push("/(supervisor)/scanner")} activeOpacity={0.8}>
          <View style={[styles.actionIcon, { backgroundColor: Colors.primary + "22" }]}>
            <Ionicons name="qr-code-outline" size={28} color={Colors.primary} />
          </View>
          <Text style={styles.actionLabel}>Scanner QR</Text>
          <Text style={styles.actionDesc}>Registar presença</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => router.push("/(supervisor)/participants")} activeOpacity={0.8}>
          <View style={[styles.actionIcon, { backgroundColor: Colors.success + "22" }]}>
            <Ionicons name="people-outline" size={28} color={Colors.success} />
          </View>
          <Text style={styles.actionLabel}>Participantes</Text>
          <Text style={styles.actionDesc}>Ver lista completa</Text>
        </TouchableOpacity>
      </View>

      {/* Recent Check-ins */}
      <Text style={styles.sectionTitle}>Últimos Check-ins</Text>
      {checkins.length === 0 ? (
        <Text style={styles.emptyText}>Nenhum check-in ainda</Text>
      ) : (
        checkins.slice(0, 8).map((c) => (
          <View key={c.id} style={styles.checkinRow}>
            <View style={styles.checkinIcon}>
              <Ionicons name="checkmark" size={16} color={Colors.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.checkinName}>{c.user_name}</Text>
              <Text style={styles.checkinTime}>{new Date(c.checked_in_at).toLocaleTimeString("pt-AO", { hour: "2-digit", minute: "2-digit" })}</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function StatCard({ icon, label, value, color }: { icon: string; label: string; value: number | string; color: string }) {
  return (
    <View style={styles.statCard}>
      <LinearGradient colors={["#0C1829", "#050D1A"]} style={styles.statCardInner}>
        <View style={[styles.statIcon, { backgroundColor: color + "22" }]}>
          <Ionicons name={icon as "people-outline"} size={20} color={color} />
        </View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </LinearGradient>
    </View>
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
  statIcon: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  statValue: { fontSize: 28, fontFamily: "Inter_700Bold", color: Colors.text },
  statLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 2 },
  attendanceCard: {
    backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder, padding: 16, marginBottom: 20,
  },
  attendanceHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  attendanceTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text },
  attendancePercent: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.success },
  attendanceBar: { height: 8, backgroundColor: Colors.surface, borderRadius: 4, overflow: "hidden", marginBottom: 8 },
  attendanceFill: { height: "100%", backgroundColor: Colors.success, borderRadius: 4 },
  attendanceDetail: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 12 },
  actionsGrid: { flexDirection: "row", gap: 12, marginBottom: 20 },
  actionCard: {
    flex: 1, backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder, padding: 16,
  },
  actionIcon: { width: 52, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  actionLabel: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.text },
  actionDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 2 },
  checkinRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.card, borderRadius: 12, padding: 12, marginBottom: 8,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  checkinIcon: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: Colors.success + "22", alignItems: "center", justifyContent: "center",
  },
  checkinName: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.text },
  checkinTime: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textMuted, marginTop: 2 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textMuted, textAlign: "center", paddingVertical: 20 },
});
