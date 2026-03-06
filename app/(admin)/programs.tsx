import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Platform, Modal, Switch,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

interface ProgramItem {
  id: string;
  title: string;
  speaker?: string;
  item_time: string;
  completed: boolean;
  item_order: number;
}

interface Program {
  id: string;
  title: string;
  description?: string;
  program_date: string;
  status: string;
  items: ProgramItem[];
}

export default function AdminProgramsScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDate, setNewDate] = useState("");
  const [itemTitle, setItemTitle] = useState("");
  const [itemSpeaker, setItemSpeaker] = useState("");
  const [itemTime, setItemTime] = useState("");

  const { data: programs = [], isLoading } = useQuery<Program[]>({
    queryKey: ["/api/programs"],
    refetchInterval: 30000,
  });

  const createProgram = useMutation({
    mutationFn: async () => {
      if (!newTitle.trim() || !newDate.trim()) throw new Error("Título e data são obrigatórios");
      const res = await apiRequest("POST", "/api/programs", {
        title: newTitle, description: newDesc, program_date: newDate,
      });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/programs"] });
      setShowCreateModal(false);
      setNewTitle(""); setNewDesc(""); setNewDate("");
    },
    onError: (err: Error) => Alert.alert("Erro", err.message.replace(/^\d+: /, "")),
  });

  const addItem = useMutation({
    mutationFn: async () => {
      if (!itemTitle.trim() || !itemTime.trim() || !selectedProgram) throw new Error("Título e hora são obrigatórios");
      const res = await apiRequest("POST", `/api/programs/${selectedProgram.id}/items`, {
        title: itemTitle, speaker: itemSpeaker, item_time: itemTime,
        item_order: (selectedProgram.items?.length || 0) + 1,
      });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/programs"] });
      setShowItemModal(false);
      setItemTitle(""); setItemSpeaker(""); setItemTime("");
    },
    onError: (err: Error) => Alert.alert("Erro", err.message.replace(/^\d+: /, "")),
  });

  const toggleItem = useMutation({
    mutationFn: async ({ programId, itemId, completed }: { programId: string; itemId: string; completed: boolean }) => {
      await apiRequest("PUT", `/api/programs/${programId}/items/${itemId}`, { completed });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/programs"] }),
  });

  const deleteProgram = useMutation({
    mutationFn: async (programId: string) => {
      await apiRequest("DELETE", `/api/programs/${programId}`, undefined);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/programs"] }),
  });

  const handleDeleteProgram = (prog: Program) => {
    Alert.alert("Eliminar Programa", `Eliminar "${prog.title}"?`, [
      { text: "Cancelar" },
      { text: "Eliminar", style: "destructive", onPress: () => deleteProgram.mutate(prog.id) },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Programa</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowCreateModal(true)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}>
        {isLoading ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: 40 }} />
        ) : programs.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={64} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>Sem programas criados</Text>
            <Text style={styles.emptyDesc}>Toque em "+" para criar o primeiro programa</Text>
          </View>
        ) : (
          programs.map((prog) => {
            const isSelected = selectedProgram?.id === prog.id;
            return (
              <View key={prog.id} style={styles.programCard}>
                <TouchableOpacity
                  style={styles.programHeader}
                  onPress={() => setSelectedProgram(isSelected ? null : prog)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.programDate}>
                      {new Date(prog.program_date).toLocaleDateString("pt-AO", { weekday: "short", day: "numeric", month: "short" })}
                    </Text>
                    <Text style={styles.programTitle}>{prog.title}</Text>
                    {prog.description && <Text style={styles.programDesc}>{prog.description}</Text>}
                    <Text style={styles.programItems}>{prog.items?.length || 0} item(s)</Text>
                  </View>
                  <View style={styles.headerBtns}>
                    <TouchableOpacity onPress={() => handleDeleteProgram(prog)} style={styles.iconBtn}>
                      <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                    </TouchableOpacity>
                    <Ionicons
                      name={isSelected ? "chevron-up" : "chevron-down"}
                      size={20} color={Colors.textMuted}
                    />
                  </View>
                </TouchableOpacity>

                {isSelected && (
                  <View style={styles.itemsContainer}>
                    {(!prog.items || prog.items.length === 0) ? (
                      <Text style={styles.noItems}>Nenhum item. Adicione um abaixo.</Text>
                    ) : (
                      prog.items.map((item) => (
                        <View key={item.id} style={styles.itemRow}>
                          <Text style={styles.itemTime}>{item.item_time}</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.itemTitle, item.completed && styles.itemTitleDone]}>
                              {item.title}
                            </Text>
                            {item.speaker && <Text style={styles.itemSpeaker}>{item.speaker}</Text>}
                          </View>
                          <Switch
                            value={item.completed}
                            onValueChange={(val) => toggleItem.mutate({ programId: prog.id, itemId: item.id, completed: val })}
                            trackColor={{ false: Colors.border, true: Colors.success }}
                            thumbColor="#fff"
                            style={{ transform: [{ scale: 0.8 }] }}
                          />
                        </View>
                      ))
                    )}
                    <TouchableOpacity
                      style={styles.addItemBtn}
                      onPress={() => { setSelectedProgram(prog); setShowItemModal(true); }}
                    >
                      <Ionicons name="add-circle-outline" size={18} color={Colors.accent} />
                      <Text style={styles.addItemText}>Adicionar Item</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create Program Modal */}
      <Modal visible={showCreateModal} transparent animationType="slide" onRequestClose={() => setShowCreateModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Novo Programa</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.fieldLabel}>Título *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Sessão de Abertura"
              placeholderTextColor={Colors.textMuted}
              value={newTitle}
              onChangeText={setNewTitle}
            />
            <Text style={styles.fieldLabel}>Descrição</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: "top" }]}
              placeholder="Descrição opcional..."
              placeholderTextColor={Colors.textMuted}
              value={newDesc}
              onChangeText={setNewDesc}
              multiline
            />
            <Text style={styles.fieldLabel}>Data * (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: 2026-03-10"
              placeholderTextColor={Colors.textMuted}
              value={newDate}
              onChangeText={setNewDate}
              keyboardType="numbers-and-punctuation"
            />
            <TouchableOpacity
              style={[styles.createBtn, createProgram.isPending && { opacity: 0.6 }]}
              onPress={() => createProgram.mutate()}
              disabled={createProgram.isPending}
            >
              {createProgram.isPending ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="add" size={20} color="#fff" />
                  <Text style={styles.createBtnText}>Criar Programa</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Item Modal */}
      <Modal visible={showItemModal} transparent animationType="slide" onRequestClose={() => setShowItemModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Adicionar Item</Text>
              <TouchableOpacity onPress={() => setShowItemModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.fieldLabel}>Título *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Apresentação - Tema X"
              placeholderTextColor={Colors.textMuted}
              value={itemTitle}
              onChangeText={setItemTitle}
            />
            <Text style={styles.fieldLabel}>Orador</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Prof. Dr. João Silva"
              placeholderTextColor={Colors.textMuted}
              value={itemSpeaker}
              onChangeText={setItemSpeaker}
            />
            <Text style={styles.fieldLabel}>Hora * (HH:MM)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: 09:00"
              placeholderTextColor={Colors.textMuted}
              value={itemTime}
              onChangeText={setItemTime}
            />
            <TouchableOpacity
              style={[styles.createBtn, addItem.isPending && { opacity: 0.6 }]}
              onPress={() => addItem.mutate()}
              disabled={addItem.isPending}
            >
              {addItem.isPending ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="add" size={20} color="#fff" />
                  <Text style={styles.createBtnText}>Adicionar</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8,
  },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text },
  addBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center",
  },
  content: { paddingHorizontal: 20 },
  emptyState: { alignItems: "center", marginTop: 60 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 16 },
  emptyDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 8 },
  programCard: {
    backgroundColor: Colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 12,
    overflow: "hidden",
  },
  programHeader: { flexDirection: "row", alignItems: "flex-start", padding: 16 },
  programDate: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.accent, textTransform: "uppercase", marginBottom: 4 },
  programTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text },
  programDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 2 },
  programItems: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted, marginTop: 4 },
  headerBtns: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  itemsContainer: { borderTopWidth: 1, borderTopColor: Colors.border, padding: 12 },
  noItems: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textMuted, textAlign: "center", paddingVertical: 8 },
  itemRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  itemTime: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.textMuted, width: 44, textAlign: "center" },
  itemTitle: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.text },
  itemTitleDone: { color: Colors.textMuted, textDecorationLine: "line-through" },
  itemSpeaker: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 2 },
  addItemBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingTop: 12,
  },
  addItemText: { color: Colors.accent, fontFamily: "Inter_600SemiBold", fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: Colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  modalHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.textSecondary, marginBottom: 8 },
  input: {
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border,
    padding: 14, color: Colors.text, fontFamily: "Inter_400Regular", fontSize: 14, marginBottom: 14,
  },
  createBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.accent, borderRadius: 14, paddingVertical: 14, gap: 8,
  },
  createBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 15 },
});
