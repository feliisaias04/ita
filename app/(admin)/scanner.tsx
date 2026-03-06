import React, { useState, useRef } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, Platform, Alert, Modal,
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

export default function AdminScannerScreen() {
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
      qc.invalidateQueries({ queryKey: ["/api/stats"] });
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
      Alert.alert("QR Inválido", "O código QR não é reconhecido pelo sistema.", [
        { text: "OK", onPress: () => { scanCooldown.current = false; } },
      ]);
    }
  };

  const handleConfirmCheckin = () => {
    if (!scanned?.id) {
      Alert.alert("Erro", "ID do participante não disponível");
      return;
    }
    checkinMutation.mutate(scanned.id);
  };

  const handleReset = () => {
    setScanned(null);
    setCheckinDone(false);
    scanCooldown.current = false;
  };

  if (Platform.OS === "web") {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 67 }]}>
        <View style={styles.webFallback}>
          <Ionicons name="qr-code-outline" size={64} color={Colors.textMuted} />
          <Text style={styles.webFallbackTitle}>Scanner QR</Text>
          <Text style={styles.webFallbackDesc}>O scanner QR está disponível apenas na versão móvel.</Text>
        </View>
      </View>
    );
  }

  if (!permission) return <View style={styles.container} />;

  if (!permission.granted) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.permissionContainer}>
          <Ionicons name="camera-outline" size={64} color={Colors.textMuted} />
          <Text style={styles.permissionTitle}>Acesso à Câmera</Text>
          <Text style={styles.permissionDesc}>Precisamos de acesso à câmera para fazer scan dos QR codes.</Text>
          <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
            <Text style={styles.permissionBtnText}>Autorizar Câmera</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {!scanActive && !scanned ? (
        <View style={styles.startContainer}>
          <Ionicons name="qr-code-outline" size={80} color={Colors.accent} />
          <Text style={styles.startTitle}>Scanner de Check-in</Text>
          <Text style={styles.startDesc}>Leia o QR code do participante para confirmar a sua presença no congresso.</Text>
          <TouchableOpacity style={styles.startBtn} onPress={() => setScanActive(true)}>
            <Ionicons name="camera" size={24} color="#fff" />
            <Text style={styles.startBtnText}>Iniciar Scanner</Text>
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
            style={[styles.cancelScanBtn, { bottom: insets.bottom + 40 }]}
            onPress={() => { setScanActive(false); scanCooldown.current = false; }}
          >
            <Ionicons name="close" size={24} color="#fff" />
            <Text style={styles.cancelScanText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      ) : scanned ? (
        <View style={styles.resultContainer}>
          <View style={[styles.resultCard, checkinDone && styles.resultCardSuccess]}>
            {checkinDone ? (
              <View style={styles.successBanner}>
                <Ionicons name="checkmark-circle" size={48} color={Colors.success} />
                <Text style={styles.successTitle}>Check-in Confirmado!</Text>
              </View>
            ) : (
              <View style={styles.infoHeader}>
                <Ionicons name="person-circle-outline" size={48} color={Colors.accent} />
                <Text style={styles.resultName}>{scanned.name}</Text>
              </View>
            )}
            <View style={styles.resultDetails}>
              {scanned.institution && <ResultRow icon="business-outline" value={scanned.institution} />}
              {scanned.category && <ResultRow icon="person-outline" value={scanned.category} />}
              {scanned.degree && <ResultRow icon="school-outline" value={scanned.degree} />}
              {scanned.axis && <ResultRow icon="layers-outline" value={scanned.axis} />}
              {scanned.email && <ResultRow icon="mail-outline" value={scanned.email} />}
            </View>
            {!checkinDone && (
              <TouchableOpacity
                style={styles.checkinBtn}
                onPress={handleConfirmCheckin}
                disabled={checkinMutation.isPending}
              >
                <Ionicons name="checkmark" size={22} color="#fff" />
                <Text style={styles.checkinBtnText}>
                  {checkinMutation.isPending ? "A registar..." : "Confirmar Presença"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={styles.scanAgainBtn} onPress={handleReset}>
            <Ionicons name="qr-code-outline" size={20} color={Colors.accent} />
            <Text style={styles.scanAgainText}>Ler Outro QR</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

function ResultRow({ icon, value }: { icon: string; value: string }) {
  return (
    <View style={styles.resultRow}>
      <Ionicons name={icon as "mail-outline"} size={16} color={Colors.textMuted} />
      <Text style={styles.resultRowText}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  webFallback: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  webFallbackTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 16 },
  webFallbackDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 8 },
  permissionContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  permissionTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 16 },
  permissionDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 8 },
  permissionBtn: {
    backgroundColor: Colors.accent, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14, marginTop: 24,
  },
  permissionBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 15 },
  startContainer: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 },
  startTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 20 },
  startDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 10, lineHeight: 22 },
  startBtn: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.accent, borderRadius: 16, paddingHorizontal: 32, paddingVertical: 16, marginTop: 32,
  },
  startBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 17 },
  scanOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  scanFrame: { width: 260, height: 260, borderRadius: 20, borderWidth: 2, borderColor: Colors.accent },
  scanHint: {
    color: "#fff", fontFamily: "Inter_500Medium", fontSize: 14,
    marginTop: 20, backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
  },
  cancelScanBtn: {
    position: "absolute", left: 0, right: 0,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, backgroundColor: "rgba(0,0,0,0.7)",
    paddingVertical: 14, marginHorizontal: 40, borderRadius: 14,
  },
  cancelScanText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 16 },
  resultContainer: { flex: 1, padding: 20, justifyContent: "center" },
  resultCard: {
    backgroundColor: Colors.card, borderRadius: 24,
    padding: 24, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  resultCardSuccess: { borderColor: Colors.success + "55" },
  successBanner: { alignItems: "center", marginBottom: 16 },
  successTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.success, marginTop: 8 },
  infoHeader: { alignItems: "center", marginBottom: 16 },
  resultName: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 8, textAlign: "center" },
  resultDetails: { gap: 10, marginBottom: 20 },
  resultRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  resultRowText: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.text, flex: 1 },
  checkinBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.success, borderRadius: 14, paddingVertical: 14, gap: 8,
  },
  checkinBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 16 },
  scanAgainBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    marginTop: 16, gap: 8,
  },
  scanAgainText: { color: Colors.accent, fontFamily: "Inter_600SemiBold", fontSize: 15 },
});
