import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, Switch, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import * as Haptics from "expo-haptics";
import { apiRequest } from "@/lib/query-client";
import { useAuth } from "@/context/AuthContext";
import Colors from "@/constants/colors";

const CATEGORY_LABELS: Record<string, string> = {
  docente_investigador: "Docente/Investigador",
  estudante: "Estudante",
  prelector: "Prelector",
  outros: "Outros",
};

const AXIS_LABELS: Record<string, string> = {
  eixo1: "Eixo 1 - Ensino e Investigação",
  eixo2: "Eixo 2 - Contribuição Agro",
  eixo3: "Eixo 3 - Integração Empresarial",
};

const STATUS_COLORS: Record<string, string> = {
  approved: Colors.success,
  pending: Colors.warning,
  rejected: Colors.danger,
};

const STATUS_LABELS: Record<string, string> = {
  approved: "Aprovado",
  pending: "Pendente",
  rejected: "Rejeitado",
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, refreshUser } = useAuth();
  const qc = useQueryClient();
  const [biometricEnabled, setBiometricEnabled] = useState(user?.biometric_enabled || false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  useEffect(() => {
    (async () => {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setBiometricAvailable(hasHw && enrolled);
    })();
    if (user) setBiometricEnabled(user.biometric_enabled);
  }, [user]);

  const { data: notifications = [] } = useQuery<{ id: string; title: string; message: string; type: string; read: boolean; created_at: string }[]>({
    queryKey: ["/api/notifications"],
  });

  const logoutMutation = useMutation({
    mutationFn: async () => { await logout(); },
    onSuccess: () => router.replace("/(auth)/login"),
    onError: () => { logout(); router.replace("/(auth)/login"); },
  });

  const toggleBiometric = async (val: boolean) => {
    if (val) {
      const savedPass = await AsyncStorage.getItem("csa_biometric_pass");
      if (!savedPass) {
        Alert.prompt(
          "Activar Biometria",
          "Introduza a sua senha para activar a autenticação biométrica",
          async (pwd) => {
            if (pwd) {
              await AsyncStorage.setItem("csa_biometric_pass", pwd);
              await apiRequest("PUT", "/api/auth/biometric", { enabled: true });
              setBiometricEnabled(true);
              refreshUser();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          },
          "secure-text"
        );
        return;
      }
    } else {
      await AsyncStorage.removeItem("csa_biometric_pass");
      await apiRequest("PUT", "/api/auth/biometric", { enabled: false });
      setBiometricEnabled(false);
      refreshUser();
    }
  };

  const handleMarkAllRead = async () => {
    await apiRequest("PUT", "/api/notifications/read-all", {});
    qc.invalidateQueries({ queryKey: ["/api/notifications"] });
  };

  const unreadNotifs = notifications.filter(n => !n.read);

  if (!user) return null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16), paddingBottom: insets.bottom + 100 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <LinearGradient colors={["#0C1829", "#050D1A"]} style={styles.profileCard}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.profileName}>{user.name}</Text>
        <Text style={styles.profileEmail}>{user.email}</Text>
        <View style={styles.statusBadge}>
          <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[user.status] }]} />
          <Text style={[styles.statusText, { color: STATUS_COLORS[user.status] }]}>
            {STATUS_LABELS[user.status]}
          </Text>
        </View>
      </LinearGradient>

      {/* Info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Informações</Text>
        <View style={styles.infoCard}>
          <InfoRow icon="school-outline" label="Grau Académico" value={user.academic_degree} />
          <InfoRow icon="person-outline" label="Categoria" value={CATEGORY_LABELS[user.category] || user.category} />
          <InfoRow icon="business-outline" label="Instituição" value={user.institution} />
          <InfoRow icon="flag-outline" label="Afiliação" value={user.affiliation_type} />
          {user.thematic_axis && (
            <InfoRow icon="layers-outline" label="Eixo Temático" value={AXIS_LABELS[user.thematic_axis] || user.thematic_axis} />
          )}
          <InfoRow
            icon="calendar-outline"
            label="Registado em"
            value={new Date(user.created_at).toLocaleDateString("pt-AO")}
            last
          />
        </View>
      </View>

      {/* Notifications */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Notificações</Text>
          {unreadNotifs.length > 0 && (
            <TouchableOpacity onPress={handleMarkAllRead}>
              <Text style={styles.markReadBtn}>Marcar todas lidas</Text>
            </TouchableOpacity>
          )}
        </View>
        {notifications.length === 0 ? (
          <Text style={styles.noNotif}>Sem notificações</Text>
        ) : (
          <View style={styles.infoCard}>
            {notifications.slice(0, 5).map((n, i) => (
              <View key={n.id} style={[styles.notifRow, i < Math.min(notifications.length, 5) - 1 && styles.notifBorder]}>
                <View style={[styles.notifIcon, { backgroundColor: n.type === "success" ? Colors.success + "22" : n.type === "error" ? Colors.danger + "22" : Colors.accent + "22" }]}>
                  <Ionicons
                    name={n.type === "success" ? "checkmark-circle" : n.type === "error" ? "close-circle" : "information-circle"}
                    size={18}
                    color={n.type === "success" ? Colors.success : n.type === "error" ? Colors.danger : Colors.accent}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.notifTitle, !n.read && styles.notifTitleUnread]}>{n.title}</Text>
                  <Text style={styles.notifMessage} numberOfLines={2}>{n.message}</Text>
                  <Text style={styles.notifTime}>{new Date(n.created_at).toLocaleDateString("pt-AO")}</Text>
                </View>
                {!n.read && <View style={styles.unreadDot} />}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Security */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Segurança</Text>
        <View style={styles.infoCard}>
          {biometricAvailable && (
            <View style={[styles.settingRow, styles.notifBorder]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Ionicons name="finger-print-outline" size={22} color={Colors.primary} />
                <View>
                  <Text style={styles.settingLabel}>Autenticação Biométrica</Text>
                  <Text style={styles.settingDesc}>Login com impressão digital</Text>
                </View>
              </View>
              <Switch
                value={biometricEnabled}
                onValueChange={toggleBiometric}
                trackColor={{ false: Colors.border, true: Colors.primary }}
                thumbColor="#fff"
              />
            </View>
          )}
          <View style={styles.settingRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Ionicons name="shield-checkmark-outline" size={22} color={Colors.success} />
              <View>
                <Text style={styles.settingLabel}>Conta Protegida</Text>
                <Text style={styles.settingDesc}>Os seus dados estão seguros</Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Logout */}
      <TouchableOpacity
        style={styles.logoutBtn}
        onPress={() => {
          Alert.alert("Terminar Sessão", "Tem a certeza?", [
            { text: "Cancelar" },
            { text: "Sair", style: "destructive", onPress: () => logoutMutation.mutate() },
          ]);
        }}
        activeOpacity={0.8}
      >
        <Ionicons name="log-out-outline" size={22} color={Colors.danger} />
        <Text style={styles.logoutText}>Terminar Sessão</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function InfoRow({ icon, label, value, last }: { icon: string; label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <Ionicons name={icon as "mail-outline"} size={18} color={Colors.primary} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  profileCard: {
    borderRadius: 24, padding: 28, alignItems: "center",
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 20,
  },
  avatarCircle: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.primary + "33",
    borderWidth: 2, borderColor: Colors.primary,
    alignItems: "center", justifyContent: "center", marginBottom: 12,
  },
  avatarText: { fontSize: 32, fontFamily: "Inter_700Bold", color: Colors.primary },
  profileName: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text },
  profileEmail: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 4 },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  section: { marginBottom: 20 },
  sectionHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 12 },
  markReadBtn: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.primary },
  noNotif: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textMuted, textAlign: "center", paddingVertical: 20 },
  infoCard: {
    backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  infoRow: { flexDirection: "row", alignItems: "flex-start", padding: 14 },
  infoRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  infoLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textMuted },
  infoValue: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.text, marginTop: 2 },
  notifRow: { flexDirection: "row", alignItems: "flex-start", padding: 12, gap: 10 },
  notifBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  notifIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  notifTitle: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  notifTitleUnread: { color: Colors.text, fontFamily: "Inter_600SemiBold" },
  notifMessage: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted, marginTop: 2 },
  notifTime: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textMuted, marginTop: 4 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary, marginTop: 6 },
  settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14 },
  settingLabel: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.text },
  settingDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted, marginTop: 2 },
  logoutBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.danger + "15", borderRadius: 14, height: 52,
    borderWidth: 1, borderColor: Colors.danger + "40", gap: 10,
  },
  logoutText: { color: Colors.danger, fontFamily: "Inter_700Bold", fontSize: 15 },
});
