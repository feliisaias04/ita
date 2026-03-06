import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Platform, Alert, Modal, TextInput,
  Linking, ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import Colors from "@/constants/colors";

const AXIS_LABELS: Record<string, string> = {
  eixo1: "Eixo 1 - Ensino e Investigação",
  eixo2: "Eixo 2 - Contribuição Agro",
  eixo3: "Eixo 3 - Integração Empresarial",
};

const STATUS_COLORS: Record<string, string> = {
  pending: Colors.warning,
  approved: Colors.success,
  rejected: Colors.danger,
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Rejeitado",
};

interface Submission {
  id: string; title: string; abstract: string; keywords: string;
  thematic_axis: string; user_name?: string; user_id: string;
  file_url?: string; file_name?: string; status: string;
  admin_notes?: string; created_at: string;
}

export default function AdminSubmissionsScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const [selected, setSelected] = useState<Submission | null>(null);
  const [notes, setNotes] = useState("");

  const { data: submissions = [], isLoading, refetch } = useQuery<Submission[]>({
    queryKey: ["/api/submissions"],
    refetchInterval: 30000,
  });

  const filtered = submissions.filter(s => s.status === filter);

  const updateMutation = useMutation({
    mutationFn: async ({ id, status, admin_notes }: { id: string; status: string; admin_notes?: string }) => {
      await apiRequest("PUT", `/api/submissions/${id}`, { status, admin_notes });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/submissions"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSelected(null);
      setNotes("");
    },
    onError: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  });

  const handleApprove = (sub: Submission) => {
    Alert.alert("Aprovar Submissão", `Aprovar "${sub.title}"?`, [
      { text: "Cancelar" },
      { text: "Aprovar", onPress: () => updateMutation.mutate({ id: sub.id, status: "approved", admin_notes: notes }) },
    ]);
  };

  const handleReject = (sub: Submission) => {
    if (!notes.trim()) {
      Alert.alert("Notas Obrigatórias", "Por favor adicione uma nota de rejeição antes de rejeitar.");
      return;
    }
    Alert.alert("Rejeitar Submissão", `Rejeitar "${sub.title}"?`, [
      { text: "Cancelar" },
      { text: "Rejeitar", style: "destructive", onPress: () => updateMutation.mutate({ id: sub.id, status: "rejected", admin_notes: notes }) },
    ]);
  };

  const handleViewFile = async (sub: Submission) => {
    if (!sub.file_url) return;
    try {
      const baseUrl = getApiUrl();
      const url = new URL(sub.file_url, baseUrl).toString();
      await Linking.openURL(url);
    } catch {
      Alert.alert("Erro", "Não foi possível abrir o ficheiro.");
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Submissões</Text>
        <Text style={styles.pageSub}>{submissions.length} total</Text>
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
                {submissions.filter(s => s.status === f).length}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="document-text-outline" size={64} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>Nenhuma submissão {STATUS_LABELS[filter].toLowerCase()}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.subCard}
              onPress={() => { setSelected(item); setNotes(item.admin_notes || ""); }}
              activeOpacity={0.8}
            >
              <View style={styles.subHeader}>
                <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[item.status] }]} />
                <Text style={[styles.statusLabel, { color: STATUS_COLORS[item.status] }]}>
                  {STATUS_LABELS[item.status]}
                </Text>
                <Text style={styles.subDate}>{new Date(item.created_at).toLocaleDateString("pt-AO")}</Text>
              </View>
              <Text style={styles.subTitle} numberOfLines={2}>{item.title}</Text>
              {item.user_name && <Text style={styles.subAuthor}>{item.user_name}</Text>}
              <Text style={styles.subAxis} numberOfLines={1}>
                {AXIS_LABELS[item.thematic_axis] || item.thematic_axis}
              </Text>
              {item.file_name && (
                <View style={styles.fileChip}>
                  <Ionicons name="document-attach-outline" size={14} color={Colors.primary} />
                  <Text style={styles.fileChipText} numberOfLines={1}>{item.file_name}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        />
      )}

      {/* Detail / Approval Modal */}
      <Modal visible={!!selected} animationType="slide" transparent onRequestClose={() => setSelected(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 20 }]}>
            {selected && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeaderRow}>
                  <Text style={styles.modalTitle} numberOfLines={3}>{selected.title}</Text>
                  <TouchableOpacity onPress={() => { setSelected(null); setNotes(""); }}>
                    <Ionicons name="close" size={24} color={Colors.text} />
                  </TouchableOpacity>
                </View>

                {selected.user_name && (
                  <View style={styles.authorBadge}>
                    <Ionicons name="person-outline" size={14} color={Colors.textMuted} />
                    <Text style={styles.authorText}>{selected.user_name}</Text>
                  </View>
                )}

                <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[selected.status] + "22" }]}>
                  <Text style={[styles.statusBadgeText, { color: STATUS_COLORS[selected.status] }]}>
                    {STATUS_LABELS[selected.status]}
                  </Text>
                </View>

                <DetailSection label="Eixo Temático" value={AXIS_LABELS[selected.thematic_axis] || selected.thematic_axis} />
                <DetailSection label="Resumo" value={selected.abstract} />
                <DetailSection label="Palavras-chave" value={selected.keywords} />

                {selected.file_name && (
                  <TouchableOpacity style={styles.fileBtn} onPress={() => handleViewFile(selected)}>
                    <Ionicons name="document-attach-outline" size={20} color={Colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fileBtnName}>{selected.file_name}</Text>
                      <Text style={styles.fileBtnHint}>Toque para abrir / descarregar</Text>
                    </View>
                    <Ionicons name="download-outline" size={20} color={Colors.primary} />
                  </TouchableOpacity>
                )}

                <Text style={styles.notesLabel}>Notas do Administrador</Text>
                <TextInput
                  style={styles.notesInput}
                  placeholder="Adicione notas sobre a submissão..."
                  placeholderTextColor={Colors.textMuted}
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  numberOfLines={3}
                />

                {selected.status === "pending" && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.rejectBtn}
                      onPress={() => handleReject(selected)}
                      disabled={updateMutation.isPending}
                    >
                      <Ionicons name="close" size={18} color={Colors.danger} />
                      <Text style={styles.rejectText}>Rejeitar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.approveBtn}
                      onPress={() => handleApprove(selected)}
                      disabled={updateMutation.isPending}
                    >
                      {updateMutation.isPending ? <ActivityIndicator color="#fff" size="small" /> : (
                        <>
                          <Ionicons name="checkmark" size={18} color="#fff" />
                          <Text style={styles.approveText}>Aprovar</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                {selected.status !== "pending" && (
                  <TouchableOpacity
                    style={styles.resetBtn}
                    onPress={() => Alert.alert("Colocar Pendente", "Colocar esta submissão como pendente?", [
                      { text: "Cancelar" },
                      { text: "Sim", onPress: () => updateMutation.mutate({ id: selected.id, status: "pending" }) },
                    ])}
                  >
                    <Text style={styles.resetText}>Repor como Pendente</Text>
                  </TouchableOpacity>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function DetailSection({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text },
  pageSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  filterRow: { flexDirection: "row", paddingHorizontal: 20, marginBottom: 12, gap: 8 },
  filterBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.surface, borderRadius: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: Colors.border, gap: 6,
  },
  filterBtnActive: { backgroundColor: Colors.primary + "22", borderColor: Colors.primary },
  filterText: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  filterTextActive: { color: Colors.primary, fontFamily: "Inter_600SemiBold" },
  filterBadge: { backgroundColor: Colors.border, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  filterBadgeActive: { backgroundColor: Colors.primary },
  filterBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.textMuted },
  filterBadgeTextActive: { color: "#fff" },
  list: { paddingHorizontal: 20 },
  emptyState: { alignItems: "center", marginTop: 60 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 16 },
  subCard: {
    backgroundColor: Colors.card, borderRadius: 16, borderWidth: 1, borderColor: Colors.cardBorder,
    padding: 16, marginBottom: 12,
  },
  subHeader: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  statusLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", flex: 1 },
  subDate: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textMuted },
  subTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.text, marginBottom: 4 },
  subAuthor: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.primary, marginBottom: 4 },
  subAxis: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginBottom: 6 },
  fileChip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: Colors.surface, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4,
    alignSelf: "flex-start", borderWidth: 1, borderColor: Colors.primary + "44",
  },
  fileChipText: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.primary, maxWidth: 200 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: Colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, maxHeight: "90%", borderWidth: 1, borderColor: Colors.cardBorder,
  },
  modalHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 },
  modalTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.text, flex: 1, paddingRight: 10 },
  authorBadge: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 },
  authorText: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  statusBadge: { alignSelf: "flex-start", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 16 },
  statusBadgeText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  detailLabel: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.textMuted, marginBottom: 4 },
  detailValue: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.text, lineHeight: 22 },
  fileBtn: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.primary + "55", padding: 14, marginBottom: 16,
  },
  fileBtnName: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.primary },
  fileBtnHint: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textMuted, marginTop: 2 },
  notesLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.textSecondary, marginBottom: 8 },
  notesInput: {
    backgroundColor: Colors.surface, borderRadius: 12, borderWidth: 1, borderColor: Colors.border,
    padding: 12, color: Colors.text, fontFamily: "Inter_400Regular", fontSize: 14,
    textAlignVertical: "top", minHeight: 80, marginBottom: 16,
  },
  actionRow: { flexDirection: "row", gap: 12, marginBottom: 8 },
  rejectBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.danger + "15", borderRadius: 12, paddingVertical: 12, gap: 6,
    borderWidth: 1, borderColor: Colors.danger + "40",
  },
  rejectText: { color: Colors.danger, fontFamily: "Inter_600SemiBold", fontSize: 14 },
  approveBtn: {
    flex: 1.5, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.success, borderRadius: 12, paddingVertical: 12, gap: 6,
  },
  approveText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 14 },
  resetBtn: { alignItems: "center", paddingVertical: 10 },
  resetText: { color: Colors.textMuted, fontFamily: "Inter_500Medium", fontSize: 13 },
});
