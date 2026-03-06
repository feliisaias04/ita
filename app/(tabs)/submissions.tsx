import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Platform, Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as DocumentPicker from "expo-document-picker";
import { fetch } from "expo/fetch";
import { File } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { useAuth } from "@/context/AuthContext";
import Colors from "@/constants/colors";

const AXES = [
  { value: "eixo1", label: "1. Ensino e Investigação aplicada ao sector agro-alimentar" },
  { value: "eixo2", label: "2. Contribuição sector agro na economia nacional" },
  { value: "eixo3", label: "3. Integração empresarial na criação de políticas de desenvolvimento" },
];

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
  id: string;
  title: string;
  abstract: string;
  keywords: string;
  thematic_axis: string;
  file_url?: string;
  file_name?: string;
  status: string;
  admin_notes?: string;
  created_at: string;
}

export default function SubmissionsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [abstract, setAbstract] = useState("");
  const [keywords, setKeywords] = useState("");
  const [axis, setAxis] = useState("");
  const [selectedFile, setSelectedFile] = useState<{ uri: string; name: string; mimeType: string } | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [viewSub, setViewSub] = useState<Submission | null>(null);

  const { data: submissions = [], isLoading, refetch } = useQuery<Submission[]>({
    queryKey: ["/api/submissions"],
    refetchInterval: 30000,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!title.trim() || !abstract.trim() || !keywords.trim() || !axis) {
        throw new Error("Todos os campos são obrigatórios");
      }
      const res = await apiRequest("POST", "/api/submissions", { title, abstract, keywords, thematic_axis: axis });
      return res.json();
    },
    onSuccess: async (sub) => {
      if (selectedFile) {
        await uploadFile(sub.id, selectedFile);
      }
      qc.invalidateQueries({ queryKey: ["/api/submissions"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Sucesso", "Submissão enviada com sucesso!");
      setShowForm(false);
      resetForm();
    },
    onError: (err: Error) => {
      Alert.alert("Erro", err.message.replace(/^\d+: /, ""));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const uploadFile = async (subId: string, file: { uri: string; name: string; mimeType: string }) => {
    setUploading(true);
    setUploadProgress(0);
    try {
      const baseUrl = getApiUrl();
      const url = new URL(`/api/submissions/${subId}/upload`, baseUrl);
      const formData = new FormData();
      const fileObj = new File(file.uri, file.name, { type: file.mimeType });
      formData.append("file", fileObj as unknown as Blob);
      const res = await fetch(url.toString(), {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Erro ao carregar ficheiro");
      setUploadProgress(100);
    } catch (err) {
      Alert.alert("Aviso", "Submissão criada mas houve erro no upload do ficheiro. Tente novamente.");
    } finally {
      setUploading(false);
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setSelectedFile({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType || "application/pdf" });
      }
    } catch {
      Alert.alert("Erro", "Não foi possível selecionar o ficheiro");
    }
  };

  const resetForm = () => {
    setTitle(""); setAbstract(""); setKeywords(""); setAxis(""); setSelectedFile(null);
    setUploadProgress(0);
  };

  const handleCancel = () => {
    Alert.alert("Cancelar", "Tem a certeza que deseja cancelar?", [
      { text: "Não" },
      { text: "Sim", onPress: () => { setShowForm(false); resetForm(); } },
    ]);
  };

  if (user?.status !== "approved") {
    return (
      <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16) }]}>
        <View style={styles.pendingContainer}>
          <Ionicons name="lock-closed-outline" size={64} color={Colors.textMuted} />
          <Text style={styles.pendingTitle}>Área de Submissão</Text>
          <Text style={styles.pendingDesc}>
            Esta área estará disponível após a aprovação da sua conta pelo administrador.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      {!showForm ? (
        <ScrollView contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 100 }]}>
          <View style={styles.headerRow}>
            <Text style={styles.pageTitle}>Submissões</Text>
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => setShowForm(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={22} color="#fff" />
              <Text style={styles.addBtnText}>Nova</Text>
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
          ) : submissions.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="document-text-outline" size={64} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>Sem submissões</Text>
              <Text style={styles.emptyDesc}>Toque em "Nova" para submeter uma apresentação</Text>
            </View>
          ) : (
            submissions.map((sub) => (
              <TouchableOpacity
                key={sub.id}
                style={styles.subCard}
                onPress={() => setViewSub(sub)}
                activeOpacity={0.8}
              >
                <View style={styles.subCardHeader}>
                  <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[sub.status] }]} />
                  <Text style={[styles.statusText, { color: STATUS_COLORS[sub.status] }]}>
                    {STATUS_LABELS[sub.status] || sub.status}
                  </Text>
                  <Text style={styles.subDate}>{new Date(sub.created_at).toLocaleDateString("pt-AO")}</Text>
                </View>
                <Text style={styles.subTitle} numberOfLines={2}>{sub.title}</Text>
                <Text style={styles.subAxis} numberOfLines={1}>
                  {AXES.find(a => a.value === sub.thematic_axis)?.label || sub.thematic_axis}
                </Text>
                {sub.file_name && (
                  <View style={styles.fileChip}>
                    <Ionicons name="document-attach-outline" size={14} color={Colors.primary} />
                    <Text style={styles.fileChipText} numberOfLines={1}>{sub.file_name}</Text>
                  </View>
                )}
                {sub.admin_notes && (
                  <View style={styles.notesBox}>
                    <Ionicons name="information-circle-outline" size={14} color={Colors.warning} />
                    <Text style={styles.notesText} numberOfLines={2}>{sub.admin_notes}</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={[styles.formContent, { paddingBottom: insets.bottom + 100 }]} keyboardShouldPersistTaps="handled">
          <View style={styles.formHeader}>
            <Text style={styles.pageTitle}>Nova Submissão</Text>
          </View>

          <FormField label="Título da Apresentação *" placeholder="Ex: Análise da cadeia de valor..." value={title} onChangeText={setTitle} multiline={false} />
          <FormField label="Resumo *" placeholder="Descreva a sua apresentação..." value={abstract} onChangeText={setAbstract} multiline numberOfLines={5} />
          <FormField label="Palavras-chave *" placeholder="Ex: agronegócio, Angola, cadeia de valor" value={keywords} onChangeText={setKeywords} multiline={false} />

          <Text style={styles.fieldLabel}>Eixo Temático *</Text>
          {AXES.map((a) => (
            <TouchableOpacity
              key={a.value}
              style={[styles.axisOption, axis === a.value && styles.axisOptionSelected]}
              onPress={() => { setAxis(a.value); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            >
              <View style={[styles.radio, axis === a.value && styles.radioSelected]}>
                {axis === a.value && <View style={styles.radioDot} />}
              </View>
              <Text style={[styles.axisLabel, axis === a.value && styles.axisLabelSelected]} numberOfLines={3}>{a.label}</Text>
            </TouchableOpacity>
          ))}

          <Text style={styles.fieldLabel}>Ficheiro (PDF/DOCX)</Text>
          <TouchableOpacity style={styles.filePickerBtn} onPress={pickDocument} activeOpacity={0.8}>
            <Ionicons name="cloud-upload-outline" size={24} color={Colors.primary} />
            <Text style={styles.filePickerText}>
              {selectedFile ? selectedFile.name : "Selecionar ficheiro PDF ou DOCX"}
            </Text>
          </TouchableOpacity>

          {uploading && (
            <View style={styles.progressContainer}>
              <View style={styles.progressBg}>
                <View style={[styles.progressFill, { width: `${uploadProgress}%` }]} />
              </View>
              <Text style={styles.progressText}>{uploadProgress}%</Text>
            </View>
          )}

          <View style={styles.formBtnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel}>
              <Ionicons name="close" size={20} color={Colors.danger} />
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, createMutation.isPending && { opacity: 0.6 }]}
              onPress={() => createMutation.mutate()}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="send-outline" size={20} color="#fff" />
                  <Text style={styles.submitBtnText}>Enviar</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* View Submission Modal */}
      <Modal visible={!!viewSub} animationType="slide" transparent onRequestClose={() => setViewSub(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle} numberOfLines={2}>{viewSub?.title}</Text>
              <TouchableOpacity onPress={() => setViewSub(null)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[viewSub?.status || "pending"] + "22" }]}>
                <Text style={[styles.statusBadgeText, { color: STATUS_COLORS[viewSub?.status || "pending"] }]}>
                  {STATUS_LABELS[viewSub?.status || "pending"]}
                </Text>
              </View>
              <Text style={styles.viewLabel}>Resumo</Text>
              <Text style={styles.viewValue}>{viewSub?.abstract}</Text>
              <Text style={styles.viewLabel}>Palavras-chave</Text>
              <Text style={styles.viewValue}>{viewSub?.keywords}</Text>
              <Text style={styles.viewLabel}>Eixo Temático</Text>
              <Text style={styles.viewValue}>{AXES.find(a => a.value === viewSub?.thematic_axis)?.label}</Text>
              {viewSub?.file_name && (
                <>
                  <Text style={styles.viewLabel}>Ficheiro</Text>
                  <View style={styles.fileChip}>
                    <Ionicons name="document-attach-outline" size={14} color={Colors.primary} />
                    <Text style={styles.fileChipText}>{viewSub.file_name}</Text>
                  </View>
                </>
              )}
              {viewSub?.admin_notes && (
                <>
                  <Text style={styles.viewLabel}>Notas do Administrador</Text>
                  <Text style={[styles.viewValue, { color: Colors.warning }]}>{viewSub.admin_notes}</Text>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function FormField({ label, placeholder, value, onChangeText, multiline, numberOfLines }: {
  label: string; placeholder: string; value: string;
  onChangeText: (t: string) => void; multiline?: boolean; numberOfLines?: number;
}) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.textInput, multiline && { height: (numberOfLines || 4) * 24, textAlignVertical: "top" }]}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        numberOfLines={numberOfLines}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  listContent: { paddingHorizontal: 20, paddingTop: 16 },
  formContent: { paddingHorizontal: 20, paddingTop: 16 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text },
  addBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: Colors.primary, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 10,
  },
  addBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 14 },
  emptyState: { alignItems: "center", marginTop: 60 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 16 },
  emptyDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 8 },
  pendingContainer: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 },
  pendingTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 20, textAlign: "center" },
  pendingDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 10, lineHeight: 22 },
  subCard: {
    backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder,
    padding: 16, marginBottom: 12,
  },
  subCardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  statusText: { fontSize: 12, fontFamily: "Inter_600SemiBold", flex: 1 },
  subDate: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textMuted },
  subTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.text, marginBottom: 6 },
  subAxis: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginBottom: 8 },
  fileChip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: Colors.surface, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6, alignSelf: "flex-start",
    borderWidth: 1, borderColor: Colors.primary + "44",
  },
  fileChipText: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.primary, maxWidth: 200 },
  notesBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 6,
    backgroundColor: "rgba(245,158,11,0.1)", borderRadius: 8, padding: 8, marginTop: 8,
  },
  notesText: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.warning, flex: 1 },
  formHeader: { marginBottom: 20 },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.textSecondary, marginBottom: 8 },
  textInput: {
    backgroundColor: Colors.card, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border,
    padding: 14, color: Colors.text,
    fontFamily: "Inter_400Regular", fontSize: 14,
  },
  axisOption: {
    flexDirection: "row", alignItems: "flex-start",
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border,
    padding: 14, marginBottom: 8, gap: 10,
  },
  axisOptionSelected: { borderColor: Colors.primary, backgroundColor: "rgba(0,200,150,0.06)" },
  radio: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 2, borderColor: Colors.textMuted,
    alignItems: "center", justifyContent: "center", marginTop: 1,
  },
  radioSelected: { borderColor: Colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  axisLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary, flex: 1 },
  axisLabelSelected: { color: Colors.text, fontFamily: "Inter_500Medium" },
  filePickerBtn: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.surface, borderRadius: 14,
    borderWidth: 2, borderColor: Colors.primary + "55", borderStyle: "dashed",
    padding: 20, marginBottom: 16, justifyContent: "center",
  },
  filePickerText: { color: Colors.textSecondary, fontFamily: "Inter_400Regular", fontSize: 14, flex: 1, textAlign: "center" },
  progressContainer: { marginBottom: 16 },
  progressBg: { height: 8, backgroundColor: Colors.surface, borderRadius: 4, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: Colors.primary, borderRadius: 4 },
  progressText: { color: Colors.textSecondary, fontFamily: "Inter_400Regular", fontSize: 12, textAlign: "right", marginTop: 4 },
  formBtnRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  cancelBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(239,68,68,0.1)", borderRadius: 14, height: 52, gap: 8,
    borderWidth: 1, borderColor: Colors.danger,
  },
  cancelBtnText: { color: Colors.danger, fontFamily: "Inter_600SemiBold", fontSize: 15 },
  submitBtn: {
    flex: 2, flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.primary, borderRadius: 14, height: 52, gap: 8,
  },
  submitBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: Colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, maxHeight: "85%", borderWidth: 1, borderColor: Colors.cardBorder,
  },
  modalHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text, flex: 1, paddingRight: 10 },
  statusBadge: { alignSelf: "flex-start", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 16 },
  statusBadgeText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  viewLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.textMuted, marginBottom: 4, marginTop: 12 },
  viewValue: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.text, lineHeight: 22 },
});
