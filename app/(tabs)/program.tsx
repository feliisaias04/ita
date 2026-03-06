import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Platform, RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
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

export default function ProgramScreen() {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const { data: programs = [], isLoading, refetch } = useQuery<Program[]>({
    queryKey: ["/api/programs"],
    refetchInterval: 30000,
  });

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
      <Text style={styles.pageTitle}>Programa</Text>
      <Text style={styles.pageSub}>CSA 2026 • Março 2026</Text>

      {isLoading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
      ) : programs.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="calendar-outline" size={64} color={Colors.textMuted} />
          <Text style={styles.emptyTitle}>Programa não disponível</Text>
          <Text style={styles.emptyDesc}>O programa será publicado em breve.</Text>
        </View>
      ) : (
        programs.map((prog) => {
          const completedCount = prog.items.filter(i => i.completed).length;
          const totalCount = prog.items.length;
          const allDone = totalCount > 0 && completedCount === totalCount;

          return (
            <View key={prog.id} style={styles.programCard}>
              <LinearGradient colors={["#0C1829", "#050D1A"]} style={styles.programHeader}>
                <View style={styles.programHeaderLeft}>
                  <Text style={styles.programDate}>
                    {new Date(prog.program_date).toLocaleDateString("pt-AO", {
                      weekday: "long", day: "numeric", month: "long",
                    })}
                  </Text>
                  <Text style={styles.programTitle}>{prog.title}</Text>
                  {prog.description ? <Text style={styles.programDesc}>{prog.description}</Text> : null}
                </View>
                <View style={[
                  styles.progStatusBadge,
                  { backgroundColor: allDone ? Colors.success + "22" : Colors.surface }
                ]}>
                  <Text style={[styles.progStatusText, { color: allDone ? Colors.success : Colors.textMuted }]}>
                    {allDone ? "Concluído" : prog.status === "active" ? "Em curso" : prog.status}
                  </Text>
                </View>
              </LinearGradient>

              {totalCount > 0 && (
                <View style={styles.progressRow}>
                  <View style={styles.progressBg}>
                    <View style={[styles.progressFill, { width: `${(completedCount / totalCount) * 100}%` }]} />
                  </View>
                  <Text style={styles.progressCount}>{completedCount}/{totalCount}</Text>
                </View>
              )}

              <View style={styles.itemsList}>
                {prog.items.length === 0 ? (
                  <Text style={styles.noItems}>Nenhum item no programa</Text>
                ) : (
                  prog.items.map((item, idx) => (
                    <View key={item.id} style={[styles.itemRow, idx < prog.items.length - 1 && styles.itemBorder]}>
                      <View style={styles.itemLeft}>
                        <Text style={styles.itemTime}>{item.item_time}</Text>
                        <View style={[styles.itemTimeline, idx < prog.items.length - 1 && styles.itemTimelineActive]} />
                      </View>
                      <View style={styles.itemContent}>
                        <View style={[styles.itemDot, item.completed && styles.itemDotDone]} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemTitle, item.completed && styles.itemTitleDone]}>
                            {item.title}
                          </Text>
                          {item.speaker && (
                            <Text style={styles.itemSpeaker}>{item.speaker}</Text>
                          )}
                        </View>
                        {item.completed && (
                          <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
                        )}
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text },
  pageSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginBottom: 20, marginTop: 4 },
  emptyState: { alignItems: "center", marginTop: 60 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text, marginTop: 16 },
  emptyDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center", marginTop: 8 },
  programCard: {
    backgroundColor: Colors.card, borderRadius: 20,
    borderWidth: 1, borderColor: Colors.cardBorder,
    marginBottom: 20, overflow: "hidden",
  },
  programHeader: { padding: 16, flexDirection: "row", alignItems: "flex-start", gap: 12 },
  programHeaderLeft: { flex: 1 },
  programDate: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.primary, textTransform: "uppercase", marginBottom: 4 },
  programTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text },
  programDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 4 },
  progStatusBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" },
  progStatusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  progressRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8, gap: 10 },
  progressBg: { flex: 1, height: 4, backgroundColor: Colors.surface, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: Colors.primary, borderRadius: 2 },
  progressCount: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.textMuted },
  itemsList: { paddingHorizontal: 16 },
  noItems: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textMuted, textAlign: "center", paddingVertical: 20 },
  itemRow: { flexDirection: "row", paddingVertical: 12 },
  itemBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  itemLeft: { width: 56, alignItems: "center", marginRight: 12 },
  itemTime: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.textMuted, textAlign: "center" },
  itemTimeline: { flex: 1, width: 1, backgroundColor: "transparent" },
  itemTimelineActive: { backgroundColor: Colors.border },
  itemContent: { flex: 1, flexDirection: "row", alignItems: "flex-start", gap: 10 },
  itemDot: {
    width: 12, height: 12, borderRadius: 6,
    borderWidth: 2, borderColor: Colors.textMuted,
    marginTop: 3,
  },
  itemDotDone: { backgroundColor: Colors.success, borderColor: Colors.success },
  itemTitle: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.text, flex: 1 },
  itemTitleDone: { color: Colors.textMuted, textDecorationLine: "line-through" },
  itemSpeaker: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 2 },
});
