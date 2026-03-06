import React, { useState, useEffect, useRef } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, Platform, Animated, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import QRCode from "react-native-qrcode-svg";
import { CameraView, useCameraPermissions } from "expo-camera";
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

export default function QRScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [showQRModal, setShowQRModal] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const scanCooldown = useRef(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: checkIn } = useQuery<{ id: string; checked_in_at: string } | null>({
    queryKey: ["/api/checkins/me"],
    refetchInterval: 30000,
  });

  const qrData = user ? JSON.stringify({
    id: user.id,
    name: user.name,
    degree: user.academic_degree,
    institution: user.institution,
    category: CATEGORY_LABELS[user.category] || user.category,
    axis: user.thematic_axis ? AXIS_LABELS[user.thematic_axis] || user.thematic_axis : "N/A",
    email: user.email,
  }) : "";

  // Auto-show QR every 2 minutes
  useEffect(() => {
    if (user?.status !== "approved") return;
    intervalRef.current = setInterval(() => {
      setShowQRModal(true);
    }, 2 * 60 * 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [user?.status]);

  // Pulse animation
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const handleOpenScanner = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert("Permissão Necessária", "A câmera é necessária para fazer scan do QR code.");
        return;
      }
    }
    setShowScanner(true);
  };

  if (!user) return null;

  if (user.status !== "approved") {
    return (
      <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16) }]}>
        <View style={styles.pendingContainer}>
          <Ionicons name="time-outline" size={64} color={Colors.warning} />
          <Text style={styles.pendingTitle}>Conta Pendente</Text>
          <Text style={styles.pendingDesc}>
            O seu QR code estará disponível após a aprovação da sua conta pelo administrador.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}>
        <Text style={styles.pageTitle}>Meu QR Code</Text>

        {/* QR Card */}
        <LinearGradient colors={["#0C1829", "#050D1A"]} style={styles.qrCard}>
          <Animated.View style={[styles.qrWrapper, { transform: [{ scale: pulseAnim }] }]}>
            <View style={styles.qrBg}>
              <QRCode
                value={qrData}
                size={200}
                backgroundColor="white"
                color="black"
              />
            </View>
          </Animated.View>
          <Text style={styles.userName}>{user.name}</Text>
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{CATEGORY_LABELS[user.category] || user.category}</Text>
            </View>
            <View style={[styles.badge, styles.badgeSecondary]}>
              <Text style={styles.badgeText}>{user.affiliation_type}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Info */}
        <View style={styles.infoCard}>
          <InfoRow icon="school-outline" label="Grau Académico" value={user.academic_degree} />
          <InfoRow icon="business-outline" label="Instituição" value={user.institution} />
          <InfoRow icon="person-outline" label="Categoria" value={CATEGORY_LABELS[user.category] || user.category} />
          {user.thematic_axis && (
            <InfoRow icon="layers-outline" label="Eixo Temático" value={AXIS_LABELS[user.thematic_axis] || user.thematic_axis} />
          )}
          <InfoRow icon="mail-outline" label="Email" value={user.email} />
        </View>

        {/* Check-in Status */}
        <View style={[styles.checkinCard, checkIn ? styles.checkinDone : styles.checkinPending]}>
          <Ionicons
            name={checkIn ? "checkmark-circle" : "ellipse-outline"}
            size={28}
            color={checkIn ? Colors.success : Colors.textMuted}
          />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.checkinTitle}>
              {checkIn ? "Presença Confirmada" : "Presença Pendente"}
            </Text>
            <Text style={styles.checkinDesc}>
              {checkIn
                ? `Check-in: ${new Date(checkIn.checked_in_at).toLocaleString("pt-AO")}`
                : "Mostre o seu QR ao chegar no congresso"}
            </Text>
          </View>
        </View>

        {/* Buttons */}
        <View style={styles.btnRow}>
          <TouchableOpacity
            style={styles.showQRBtn}
            onPress={() => setShowQRModal(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="qr-code" size={22} color="#fff" />
            <Text style={styles.btnText}>Ver QR</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.scanBtn}
            onPress={handleOpenScanner}
            activeOpacity={0.85}
          >
            <Ionicons name="camera-outline" size={22} color={Colors.primary} />
            <Text style={[styles.btnText, { color: Colors.primary }]}>Scanner</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* QR Modal */}
      <Modal visible={showQRModal} transparent animationType="fade" onRequestClose={() => setShowQRModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>O Seu QR Code</Text>
              <TouchableOpacity onPress={() => setShowQRModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalQRContainer}>
              <QRCode value={qrData} size={240} backgroundColor="white" color="black" />
            </View>
            <Text style={styles.modalName}>{user.name}</Text>
            <Text style={styles.modalInfo}>{CATEGORY_LABELS[user.category] || user.category} • {user.institution}</Text>
            <View style={styles.checkList}>
              {["Mostrar código QR", "Confirmar presença", "Certificado"].map((item) => (
                <View key={item} style={styles.checkItem}>
                  <Ionicons name="checkmark-circle" size={18} color={Colors.primary} />
                  <Text style={styles.checkText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* Scanner Modal */}
      {showScanner && permission?.granted && (
        <Modal visible={showScanner} animationType="slide" onRequestClose={() => setShowScanner(false)}>
          <View style={{ flex: 1, backgroundColor: "#000" }}>
            <CameraView
              style={{ flex: 1 }}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => {
                if (scanCooldown.current) return;
                scanCooldown.current = true;
                try {
                  const parsed = JSON.parse(data);
                  Alert.alert("QR Lido", `Participante: ${parsed.name || data}`, [
                    { text: "OK", onPress: () => { setShowScanner(false); scanCooldown.current = false; } },
                  ]);
                } catch {
                  Alert.alert("Info", data, [
                    { text: "OK", onPress: () => { setShowScanner(false); scanCooldown.current = false; } },
                  ]);
                }
              }}
            />
            <TouchableOpacity
              style={[styles.closeScannerBtn, { bottom: insets.bottom + 32 }]}
              onPress={() => setShowScanner(false)}
            >
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            <View style={styles.scanOverlay}>
              <View style={styles.scanFrame} />
              <Text style={styles.scanHint}>Aponte para o QR code</Text>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon as "mail-outline"} size={16} color={Colors.primary} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20, paddingTop: 16 },
  pendingContainer: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 },
  pendingTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 20, textAlign: "center" },
  pendingDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 10, lineHeight: 22 },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 20 },
  qrCard: {
    borderRadius: 24, padding: 28, alignItems: "center",
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 16,
  },
  qrWrapper: { marginBottom: 20 },
  qrBg: { padding: 12, backgroundColor: "#fff", borderRadius: 16 },
  userName: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 10 },
  badgeRow: { flexDirection: "row", gap: 8 },
  badge: {
    backgroundColor: Colors.primary + "33", borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: Colors.primary,
  },
  badgeSecondary: { backgroundColor: Colors.secondary + "33", borderColor: Colors.secondary },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.text },
  infoCard: {
    backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 16,
  },
  infoRow: {
    flexDirection: "row", alignItems: "flex-start",
    padding: 14, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  infoLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textMuted },
  infoValue: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.text, marginTop: 1 },
  checkinCard: {
    flexDirection: "row", alignItems: "center",
    borderRadius: 16, padding: 16,
    borderWidth: 1, marginBottom: 16,
  },
  checkinDone: { backgroundColor: "rgba(34,197,94,0.1)", borderColor: "rgba(34,197,94,0.3)" },
  checkinPending: { backgroundColor: Colors.surface, borderColor: Colors.border },
  checkinTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text },
  checkinDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 2 },
  btnRow: { flexDirection: "row", gap: 12 },
  showQRBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.primary, borderRadius: 14, height: 52, gap: 8,
  },
  scanBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.surface, borderRadius: 14, height: 52, gap: 8,
    borderWidth: 1, borderColor: Colors.primary,
  },
  btnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", alignItems: "center", justifyContent: "center", padding: 20 },
  modalCard: {
    backgroundColor: Colors.card, borderRadius: 24,
    padding: 24, width: "100%", maxWidth: 380,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text },
  modalQRContainer: { alignItems: "center", padding: 14, backgroundColor: "#fff", borderRadius: 16, marginBottom: 16 },
  modalName: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text, textAlign: "center" },
  modalInfo: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 4, marginBottom: 16 },
  checkList: { gap: 8 },
  checkItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  checkText: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  closeScannerBtn: {
    position: "absolute", right: 24,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center",
  },
  scanOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  scanFrame: {
    width: 250, height: 250, borderRadius: 16,
    borderWidth: 2, borderColor: Colors.primary,
    backgroundColor: "transparent",
  },
  scanHint: {
    color: "#fff", fontFamily: "Inter_500Medium",
    marginTop: 20, fontSize: 14, backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
  },
});
