import React, { useState, useEffect, useRef } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Platform, Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "@/context/AuthContext";
import Colors from "@/constants/colors";

const CONGRESS_START = new Date("2026-03-01T00:00:00");
const CONGRESS_END = new Date("2026-03-31T23:59:59");

const AXES = [
  {
    num: "01",
    title: "Ensino e Investigação",
    desc: "Aplicada ao sector agro-alimentar",
    icon: "school-outline" as const,
    color: "#00C896",
  },
  {
    num: "02",
    title: "Contribuição Agro",
    desc: "Na economia nacional",
    icon: "bar-chart-outline" as const,
    color: "#1565C0",
  },
  {
    num: "03",
    title: "Integração Empresarial",
    desc: "Políticas de desenvolvimento do sector agro em Angola",
    icon: "business-outline" as const,
    color: "#F59E0B",
  },
];

function useCountdown() {
  const now = Date.now();
  const target = CONGRESS_START.getTime();
  const end = CONGRESS_END.getTime();
  const inProgress = now >= target && now <= end;
  const targetTime = inProgress ? end : target;

  const [diff, setDiff] = useState(Math.max(0, targetTime - Date.now()));

  useEffect(() => {
    const timer = setInterval(() => setDiff(Math.max(0, targetTime - Date.now())), 1000);
    return () => clearInterval(timer);
  }, [targetTime]);

  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  return { days, hours, minutes, seconds, inProgress };
}

function CountdownBox({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.countBox}>
      <LinearGradient colors={["#1A2A45", "#0F1D35"]} style={styles.countBoxInner}>
        <Text style={styles.countNum}>{String(value).padStart(2, "0")}</Text>
      </LinearGradient>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

function StatsTable({ stats }: { stats: { category: string; affiliation_type: string; count: string }[] }) {
  const get = (cat: string, aff: string) => {
    const row = stats.find(s => s.category === cat && s.affiliation_type === aff);
    return row ? row.count : "0";
  };

  return (
    <View style={styles.table}>
      <View style={styles.tableHeaderRow}>
        <View style={styles.tableCell0} />
        <View style={styles.tableHeaderCell}><Text style={styles.tableHeaderText}>URNM</Text></View>
        <View style={styles.tableHeaderCell}><Text style={styles.tableHeaderText}>Externo</Text></View>
      </View>
      {[
        { label: "Docentes/Investigadores", key: "docente_investigador" },
        { label: "Estudantes", key: "estudante" },
        { label: "Outros", key: "outros" },
        { label: "Prelectores", key: "prelector" },
      ].map((row, i) => (
        <View key={row.key} style={[styles.tableRow, i % 2 === 0 && styles.tableRowAlt]}>
          <View style={styles.tableCell0}><Text style={styles.tableCellLabel}>{row.label}</Text></View>
          <View style={styles.tableCell}><Text style={styles.tableCellValue}>{get(row.key, "URNM")}</Text></View>
          <View style={styles.tableCell}><Text style={styles.tableCellValue}>{get(row.key, "externo")}</Text></View>
        </View>
      ))}
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { days, hours, minutes, seconds, inProgress } = useCountdown();
  const { data: stats = [], refetch, isLoading } = useQuery<{ category: string; affiliation_type: string; count: string }[]>({
    queryKey: ["/api/stats"],
    refetchInterval: 30000,
  });
  const { data: notifications = [] } = useQuery<{ id: string; read: boolean }[]>({
    queryKey: ["/api/notifications"],
    refetchInterval: 60000,
  });
  const [refreshing, setRefreshing] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16), paddingBottom: insets.bottom + 100 },
      ]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.greeting}>Olá, {user?.name?.split(" ")[0]}</Text>
          <Text style={styles.subGreeting}>Bem-vindo ao CSA 2026</Text>
        </View>
        <View style={styles.headerRight}>
          {unreadCount > 0 && (
            <View style={styles.notifBadge}>
              <Ionicons name="notifications" size={20} color={Colors.text} />
              <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount}</Text></View>
            </View>
          )}
          <Image source={require("@/assets/images/icon.png")} style={styles.headerLogo} resizeMode="contain" />
        </View>
      </View>

      {/* Countdown */}
      <LinearGradient colors={["#0C1829", "#050D1A"]} style={styles.countdownCard}>
        <Text style={styles.countdownTitle}>
          {inProgress ? "Congresso em Andamento!" : "Contagem Regressiva"}
        </Text>
        <Text style={styles.countdownSub}>
          {inProgress ? "01 a 31 de Março de 2026" : "Começa em 01 de Março de 2026"}
        </Text>
        <View style={styles.countRow}>
          <CountdownBox value={days} label="D" />
          <Text style={styles.countSep}>:</Text>
          <CountdownBox value={hours} label="H" />
          <Text style={styles.countSep}>:</Text>
          <CountdownBox value={minutes} label="M" />
          <Text style={styles.countSep}>:</Text>
          <CountdownBox value={seconds} label="S" />
        </View>
      </LinearGradient>

      {/* Status Card */}
      {user?.status === "pending" && (
        <View style={styles.statusCard}>
          <Ionicons name="time-outline" size={24} color={Colors.warning} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.statusTitle}>Conta Pendente</Text>
            <Text style={styles.statusDesc}>O seu registo está a aguardar aprovação do administrador.</Text>
          </View>
        </View>
      )}

      {/* Participants Table */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Participantes Aprovados</Text>
      </View>
      <View style={styles.tableCard}>
        <StatsTable stats={stats} />
      </View>

      {/* Thematic Axes */}
      <Text style={styles.sectionTitle}>Eixos Temáticos</Text>
      {AXES.map((ax) => (
        <LinearGradient
          key={ax.num}
          colors={["#0C1829", "#050D1A"]}
          style={styles.axisCard}
        >
          <View style={[styles.axisNum, { backgroundColor: ax.color + "22" }]}>
            <Text style={[styles.axisNumText, { color: ax.color }]}>{ax.num}</Text>
          </View>
          <View style={styles.axisContent}>
            <Ionicons name={ax.icon} size={18} color={ax.color} style={{ marginBottom: 4 }} />
            <Text style={styles.axisTitle}>{ax.title}</Text>
            <Text style={styles.axisDesc}>{ax.desc}</Text>
          </View>
        </LinearGradient>
      ))}

      {/* Price Table Hint */}
      <View style={styles.priceCard}>
        <Text style={styles.priceTitle}>Preços em Kwanza</Text>
        <View style={styles.priceTable}>
          <View style={styles.priceHeaderRow}>
            <View style={{ flex: 1.4 }} />
            <View style={styles.priceCatHeader}><Text style={styles.priceHeaderText}>Docentes/Investigadores</Text></View>
            <View style={styles.priceCatHeader}><Text style={styles.priceHeaderText}>Estudantes</Text></View>
            <View style={styles.priceCatHeader}><Text style={styles.priceHeaderText}>Outros</Text></View>
          </View>
          <View style={styles.priceSubRow}>
            <View style={{ flex: 1.4 }} />
            {["URNM", "Ext", "URNM", "Ext", "URNM", "Ext"].map((h, i) => (
              <View key={i} style={styles.priceSubCell}>
                <Text style={styles.priceSubText}>{h}</Text>
              </View>
            ))}
          </View>
          <View style={styles.priceDataRow}>
            <Text style={styles.priceRowLabel}>Espectadores</Text>
            {["5.000", "7.000", "3.000", "4.000", "5.000", "10.000"].map((v, i) => (
              <View key={i} style={styles.priceDataCell}>
                <Text style={styles.priceDataText}>{v}</Text>
              </View>
            ))}
          </View>
          <View style={[styles.priceDataRow, { backgroundColor: "transparent" }]}>
            <Text style={styles.priceRowLabel}>Prelectores</Text>
            <View style={{ flex: 6, alignItems: "center" }}>
              <Text style={[styles.priceDataText, { color: Colors.primary }]}>20.000</Text>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  greeting: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text },
  subGreeting: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  notifBadge: { position: "relative" },
  badge: {
    position: "absolute", top: -6, right: -6,
    backgroundColor: Colors.danger, borderRadius: 8,
    width: 16, height: 16, alignItems: "center", justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 10, fontFamily: "Inter_700Bold" },
  headerLogo: { width: 40, height: 40 },
  countdownCard: {
    borderRadius: 20, padding: 20,
    marginBottom: 16, borderWidth: 1, borderColor: Colors.cardBorder,
    alignItems: "center",
  },
  countdownTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 4 },
  countdownSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginBottom: 16 },
  countRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  countBox: { alignItems: "center" },
  countBoxInner: {
    width: 64, height: 64, borderRadius: 14,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  countNum: { fontSize: 28, fontFamily: "Inter_700Bold", color: Colors.text },
  countLabel: { fontSize: 10, fontFamily: "Inter_500Medium", color: Colors.textMuted, marginTop: 4 },
  countSep: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.textMuted, marginBottom: 16 },
  statusCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "rgba(245,158,11,0.1)", borderRadius: 16,
    borderWidth: 1, borderColor: "rgba(245,158,11,0.3)",
    padding: 16, marginBottom: 16,
  },
  statusTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.warning },
  statusDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 12, marginTop: 4 },
  tableCard: {
    backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder,
    marginBottom: 20, overflow: "hidden",
  },
  table: {},
  tableHeaderRow: { flexDirection: "row", backgroundColor: Colors.surface, paddingVertical: 10 },
  tableHeaderCell: { flex: 1, alignItems: "center" },
  tableHeaderText: { fontSize: 12, fontFamily: "Inter_700Bold", color: Colors.primary },
  tableCell0: { flex: 1.4, paddingHorizontal: 12, justifyContent: "center" },
  tableRow: { flexDirection: "row", paddingVertical: 10, alignItems: "center" },
  tableRowAlt: { backgroundColor: "rgba(255,255,255,0.02)" },
  tableCell: { flex: 1, alignItems: "center" },
  tableCellLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  tableCellValue: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.text },
  axisCard: {
    flexDirection: "row", borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder,
    padding: 16, marginBottom: 12, alignItems: "flex-start", gap: 14,
  },
  axisNum: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  axisNumText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  axisContent: { flex: 1 },
  axisTitle: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.text },
  axisDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 2 },
  priceCard: {
    backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder,
    padding: 16, marginBottom: 20, overflow: "hidden",
  },
  priceTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text, marginBottom: 12 },
  priceTable: {},
  priceHeaderRow: { flexDirection: "row", marginBottom: 4 },
  priceCatHeader: { flex: 2, alignItems: "center" },
  priceHeaderText: { fontSize: 9, fontFamily: "Inter_600SemiBold", color: Colors.textSecondary, textAlign: "center" },
  priceSubRow: { flexDirection: "row", marginBottom: 8, borderBottomWidth: 1, borderBottomColor: Colors.border, paddingBottom: 6 },
  priceSubCell: { flex: 1, alignItems: "center" },
  priceSubText: { fontSize: 9, fontFamily: "Inter_500Medium", color: Colors.textMuted },
  priceDataRow: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.border,
    backgroundColor: "rgba(255,255,255,0.02)",
  },
  priceRowLabel: { flex: 1.4, fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.text },
  priceDataCell: { flex: 1, alignItems: "center" },
  priceDataText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: Colors.textSecondary },
});
