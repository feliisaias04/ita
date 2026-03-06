import React, { useState, useRef } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, Platform, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

interface ScannedUser {
  id: string;
  name: string;
  degree?: string;
  institution?: string;
  category?: string;
  axis?: string;
  email?: string;
}

export default function SupervisorScannerScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState<ScannedUser | null>(null);
  const [scanActive, setScanActive] = useState(false);
  const [checkinDone, setCheckinDone] = useState(false);
  const scanCooldown = useRef(false);

  const checkinMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest("POST", "/api/checkins", { user_id: userId });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/checkins"] });
      setCheckinDone(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    onError: (err: Error) => {
      const msg = err.message.replace(/^\d+: /, "");
      if (msg.includes("409") || msg.toLowerCase().includes("already")) {
        setCheckinDone(true);
        Alert.alert("Aviso", "Check-in já realizado anteriormente");
      } else {
        Alert.alert("Erro", "Não foi possível realizar o check-in");
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const handleBarcodeScan = ({ data }: { data: string }) => {
    if (scanCooldown.current) return;
    scanCooldown.current = true;
    try {
      const parsed: ScannedUser = JSON.parse(data);
      setScanActive(false);
      setScanned(parsed);
      setCheckinDone(false);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      Alert.alert("QR Inválido", "Código não reconhecido.", [
        { text: "OK", onPress: () => { scanCooldown.current = false; } },
      ]);
    }
  };

  const handleReset = () => {
    setScanned(null);
    setCheckinDone(false);
    scanCooldown.current = false;
  };

  if (Platform.OS === "web") {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 67 }]}>
        <View style={styles.center}>
          <Ionicons name="qr-code-outline" size={64} color={Colors.textMuted} />
          <Text style={styles.centerTitle}>Scanner QR</Text>
          <Text style={styles.centerDesc}>Disponível apenas na versão móvel.</Text>
        </View>
      </View>
    );
  }

  if (!permission?.granted) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.center}>
          <Ionicons name="camera-outline" size={64} color={Colors.textMuted} />
          <Text style={styles.centerTitle}>Acesso à Câmera</Text>
          <Text style={styles.centerDesc}>Precisamos de acesso à câmera para o scanner.</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={requestPermission}>
            <Text style={styles.primaryBtnText}>Autorizar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {!scanActive && !scanned ? (
        <View style={styles.center}>
          <Ionicons name="qr-code-outline" size={80} color={Colors.success} />
          <Text style={styles.centerTitle}>Scanner de Presença</Text>
          <Text style={styles.centerDesc}>Leia o QR code do participante para registar a presença.</Text>
          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: Colors.success }]} onPress={() => setScanActive(true)}>
            <Ionicons name="camera" size={22} color="#fff" />
            <Text style={styles.primaryBtnText}>Iniciar Scanner</Text>
          </TouchableOpacity>
        </View>
      ) : scanActive ? (
        <View style={{ flex: 1 }}>
          <CameraView
            style={{ flex: 1 }}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={handleBarcodeScan}
          />
          <View style={styles.scanOverlay}>
            <View style={styles.scanFrame} />
            <Text style={styles.scanHint}>Aponte para o QR do participante</Text>
          </View>
          <TouchableOpacity
            style={[styles.cancelBtn, { bottom: insets.bottom + 40 }]}
            onPress={() => { setScanActive(false); scanCooldown.current = false; }}
          >
            <Ionicons name="close" size={24} color="#fff" />
            <Text style={styles.cancelBtnText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      ) : scanned ? (
        <View style={styles.resultContainer}>
          <View style={[styles.resultCard, checkinDone && styles.resultCardSuccess]}>
            {checkinDone ? (
              <View style={styles.successHeader}>
                <Ionicons name="checkmark-circle" size={56} color={Colors.success} />
                <Text style={styles.successTitle}>Presença Registada!</Text>
                <Text style={styles.successName}>{scanned.name}</Text>
              </View>
            ) : (
              <>
                <View style={styles.userHeader}>
                  <View style={styles.userAvatar}>
                    <Text style={styles.userAvatarText}>{scanned.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <Text style={styles.userName}>{scanned.name}</Text>
                  {scanned.institution && <Text style={styles.userInstitution}>{scanned.institution}</Text>}
                </View>
                <View style={styles.detailsGrid}>
                  {scanned.category && <DetailRow label="Categoria" value={scanned.category} />}
                  {scanned.degree && <DetailRow label="Grau" value={scanned.degree} />}
                  {scanned.email && <DetailRow label="Email" value={scanned.email} />}
                </View>
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: Colors.success, marginTop: 8 }]}
                  onPress={() => {
                    if (!scanned?.id) return;
                    checkinMutation.mutate(scanned.id);
                  }}
                  disabled={checkinMutation.isPending}
                >
                  <Ionicons name="checkmark" size={22} color="#fff" />
                  <Text style={styles.primaryBtnText}>
                    {checkinMutation.isPending ? "A registar..." : "Confirmar Presença"}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
          <TouchableOpacity style={styles.scanAgainBtn} onPress={handleReset}>
            <Ionicons name="qr-code-outline" size={20} color={Colors.success} />
            <Text style={styles.scanAgainText}>Ler Outro QR</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 },
  centerTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 16 },
  centerDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 8, lineHeight: 22 },
  primaryBtn: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.success, borderRadius: 16, paddingHorizontal: 28, paddingVertical: 14, marginTop: 24,
  },
  primaryBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 16 },
  scanOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  scanFrame: { width: 260, height: 260, borderRadius: 20, borderWidth: 2, borderColor: Colors.success },
  scanHint: {
    color: "#fff", fontFamily: "Inter_500Medium", fontSize: 14, marginTop: 20,
    backgroundColor: "rgba(0,0,0,0.6)", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
  },
  cancelBtn: {
    position: "absolute", left: 0, right: 0,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, backgroundColor: "rgba(0,0,0,0.7)",
    paddingVertical: 14, marginHorizontal: 40, borderRadius: 14,
  },
  cancelBtnText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 16 },
  resultContainer: { flex: 1, padding: 20, justifyContent: "center" },
  resultCard: {
    backgroundColor: Colors.card, borderRadius: 24, padding: 24,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  resultCardSuccess: { borderColor: Colors.success + "55" },
  successHeader: { alignItems: "center", paddingVertical: 16 },
  successTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.success, marginTop: 12 },
  successName: { fontSize: 16, fontFamily: "Inter_500Medium", color: Colors.text, marginTop: 4 },
  userHeader: { alignItems: "center", marginBottom: 16 },
  userAvatar: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: Colors.success + "22", alignItems: "center", justifyContent: "center", marginBottom: 10,
  },
  userAvatarText: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.success },
  userName: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.text, textAlign: "center" },
  userInstitution: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 4 },
  detailsGrid: { gap: 10, marginBottom: 16 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: Colors.border },
  detailLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted },
  detailValue: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.text },
  scanAgainBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    marginTop: 16, gap: 8,
  },
  scanAgainText: { color: Colors.success, fontFamily: "Inter_600SemiBold", fontSize: 15 },
});
