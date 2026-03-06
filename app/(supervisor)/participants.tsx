import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Platform, TextInput, Modal, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

const CAT_LABELS: Record<string, string> = {
  docente_investigador: "Docente/Investigador",
  estudante: "Estudante",
  prelector: "Prelector",
  outros: "Outros",
};

interface User {
  id: string; name: string; email: string; role?: string;
  category: string; academic_degree: string; institution: string;
  affiliation_type: string; thematic_axis?: string; status: string;
}

interface CheckIn { user_id: string; checked_in_at: string; }

export default function SupervisorParticipantsScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
    refetchInterval: 60000,
  });

  const { data: checkins = [] } = useQuery<CheckIn[]>({
    queryKey: ["/api/checkins"],
    refetchInterval: 30000,
  });

  const checkinMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest("POST", "/api/checkins", { user_id: userId });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/checkins"] });
      Alert.alert("Sucesso", "Presença registada!");
      setSelectedUser(null);
    },
    onError: (err: Error) => {
      const msg = err.message.replace(/^\d+: /, "");
      if (msg.includes("409")) Alert.alert("Aviso", "Presença já foi registada");
      else Alert.alert("Erro", "Não foi possível registar presença");
    },
  });

  const approved = users.filter(u => u.status === "approved" && u.role !== "admin" && u.role !== "supervisor");
  const filtered = approved.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.institution.toLowerCase().includes(search.toLowerCase())
  );

  const isCheckedIn = (userId: string) => checkins.some(c => c.user_id === userId);

  const getQrData = (u: User) => JSON.stringify({
    id: u.id, name: u.name, degree: u.academic_degree,
    institution: u.institution,
    category: CAT_LABELS[u.category] || u.category,
    email: u.email,
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Participantes</Text>
        <Text style={styles.pageSub}>
          {checkins.length}/{approved.length} presentes
        </Text>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Pesquisar..."
          placeholderTextColor={Colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <ActivityIndicator color={Colors.success} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={64} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>Nenhum participante encontrado</Text>
            </View>
          }
          renderItem={({ item }) => {
            const checkedIn = isCheckedIn(item.id);
            return (
              <TouchableOpacity
                style={[styles.participantCard, checkedIn && styles.participantCardChecked]}
                onPress={() => setSelectedUser(item)}
                activeOpacity={0.8}
              >
                <View style={[styles.avatar, checkedIn && styles.avatarChecked]}>
                  <Text style={[styles.avatarText, checkedIn && styles.avatarTextChecked]}>
                    {item.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName}>{item.name}</Text>
                  <Text style={styles.userInstitution}>{item.institution}</Text>
                  <View style={styles.tagRow}>
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>{CAT_LABELS[item.category] || item.category}</Text>
                    </View>
                  </View>
                </View>
                {checkedIn ? (
                  <Ionicons name="checkmark-circle" size={24} color={Colors.success} />
                ) : (
                  <Ionicons name="ellipse-outline" size={24} color={Colors.textMuted} />
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}

      <Modal visible={!!selectedUser} animationType="slide" transparent onRequestClose={() => setSelectedUser(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 20 }]}>
            {selectedUser && (
              <>
                <View style={styles.modalHeaderRow}>
                  <Text style={styles.modalName}>{selectedUser.name}</Text>
                  <TouchableOpacity onPress={() => setSelectedUser(null)}>
                    <Ionicons name="close" size={24} color={Colors.text} />
                  </TouchableOpacity>
                </View>
                <View style={styles.qrContainer}>
                  <QRCode value={getQrData(selectedUser)} size={180} backgroundColor="white" color="black" />
                </View>
                <View style={styles.infoList}>
                  <InfoRow label="Email" value={selectedUser.email} />
                  <InfoRow label="Grau" value={selectedUser.academic_degree} />
                  <InfoRow label="Categoria" value={CAT_LABELS[selectedUser.category] || selectedUser.category} />
                  <InfoRow label="Instituição" value={selectedUser.institution} />
                </View>
                {isCheckedIn(selectedUser.id) ? (
                  <View style={styles.checkedBadge}>
                    <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
                    <Text style={styles.checkedBadgeText}>Presença já registada</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.checkinBtn}
                    onPress={() => {
                      Alert.alert("Confirmar", `Registar presença de ${selectedUser.name}?`, [
                        { text: "Cancelar" },
                        { text: "Confirmar", onPress: () => checkinMutation.mutate(selectedUser.id) },
                      ]);
                    }}
                  >
                    <Ionicons name="checkmark" size={20} color="#fff" />
                    <Text style={styles.checkinBtnText}>Registar Presença</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text },
  pageSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  searchBox: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.surface, borderRadius: 14, paddingHorizontal: 14,
    height: 46, marginHorizontal: 20, marginBottom: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  searchInput: { flex: 1, color: Colors.text, fontFamily: "Inter_400Regular", fontSize: 14 },
  list: { paddingHorizontal: 20 },
  emptyState: { alignItems: "center", marginTop: 60 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 16 },
  participantCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.card, borderRadius: 14,
    borderWidth: 1, borderColor: Colors.cardBorder, padding: 14, marginBottom: 8,
  },
  participantCardChecked: { borderColor: Colors.success + "44", backgroundColor: "rgba(34,197,94,0.04)" },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.primary + "22", alignItems: "center", justifyContent: "center",
  },
  avatarChecked: { backgroundColor: Colors.success + "22" },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.primary },
  avatarTextChecked: { color: Colors.success },
  userName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text },
  userInstitution: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 2 },
  tagRow: { flexDirection: "row", marginTop: 4 },
  tag: { backgroundColor: Colors.surface, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  tagText: { fontSize: 10, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: Colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, maxHeight: "85%", borderWidth: 1, borderColor: Colors.cardBorder,
  },
  modalHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  modalName: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text, flex: 1 },
  qrContainer: { alignItems: "center", padding: 12, backgroundColor: "#fff", borderRadius: 16, marginBottom: 16 },
  infoList: { gap: 8, marginBottom: 16 },
  infoRow: { flexDirection: "row", justifyContent: "space-between" },
  infoLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted },
  infoValue: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.text, flex: 1, textAlign: "right" },
  checkedBadge: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.success + "22", borderRadius: 14, paddingVertical: 14,
    borderWidth: 1, borderColor: Colors.success + "44",
  },
  checkedBadgeText: { color: Colors.success, fontFamily: "Inter_600SemiBold", fontSize: 15 },
  checkinBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.success, borderRadius: 14, paddingVertical: 14, gap: 8,
  },
  checkinBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 15 },
});
