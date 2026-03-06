import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, ScrollView, Platform, Animated,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

const STEPS = ["Dados Pessoais", "Categoria & Grau", "Instituição", "Confirmação"];

const CATEGORIES = [
  { value: "docente_investigador", label: "Docente/Investigador" },
  { value: "estudante", label: "Estudante" },
  { value: "prelector", label: "Prelector (Autor)" },
  { value: "outros", label: "Outros" },
];

const DEGREES = [
  "Licenciado", "Mestre", "Doutor", "Pós-Doutor",
  "Professor", "Investigador", "Técnico", "Outro",
];

const AFFILIATIONS = [
  { value: "URNM", label: "URNM (Interno)" },
  { value: "externo", label: "Externo" },
];

const AXES = [
  { value: "eixo1", label: "1. Ensino e Investigação aplicada ao sector agro-alimentar" },
  { value: "eixo2", label: "2. Contribuição sector agro na economia nacional" },
  { value: "eixo3", label: "3. Integração empresarial na criação de políticas de desenvolvimento" },
];

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [category, setCategory] = useState("");
  const [degree, setDegree] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [institution, setInstitution] = useState("");
  const [thematicAxis, setThematicAxis] = useState("");

  const progress = ((step + 1) / STEPS.length) * 100;

  const validateStep = () => {
    if (step === 0) {
      if (!name.trim()) { Alert.alert("Erro", "Nome é obrigatório"); return false; }
      if (!email.trim() || !email.includes("@")) { Alert.alert("Erro", "Email válido é obrigatório"); return false; }
      if (password.length < 6) { Alert.alert("Erro", "Senha deve ter pelo menos 6 caracteres"); return false; }
      if (password !== confirmPassword) { Alert.alert("Erro", "Senhas não coincidem"); return false; }
    }
    if (step === 1) {
      if (!category) { Alert.alert("Erro", "Selecione a categoria"); return false; }
      if (!degree) { Alert.alert("Erro", "Selecione o grau académico"); return false; }
    }
    if (step === 2) {
      if (!institution.trim()) { Alert.alert("Erro", "Instituição é obrigatória"); return false; }
      if (!affiliation) { Alert.alert("Erro", "Selecione o tipo de afiliação"); return false; }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep()) return;
    if (step < STEPS.length - 1) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 0) { setStep(step - 1); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }
    else router.back();
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await apiRequest("POST", "/api/auth/register", {
        name: name.trim(), email: email.trim(), password,
        category, academic_degree: degree, institution: institution.trim(),
        affiliation_type: affiliation, thematic_axis: thematicAxis,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Registo Enviado!",
        "O seu registo foi enviado com sucesso. Aguarde a aprovação do administrador.",
        [{ text: "OK", onPress: () => router.replace("/(auth)/login") }]
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao registar";
      Alert.alert("Erro", msg.replace(/^\d+: /, ""));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  const renderStep0 = () => (
    <>
      <InputField label="Nome Completo" icon="person-outline" value={name} onChangeText={setName} placeholder="Ex: João Silva" />
      <InputField label="Email" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="email@exemplo.ao" keyboardType="email-address" autoCapitalize="none" />
      <View>
        <Text style={styles.label}>Senha</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="lock-closed-outline" size={18} color={Colors.textMuted} style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Mínimo 6 caracteres"
            placeholderTextColor={Colors.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPass}
          />
          <TouchableOpacity onPress={() => setShowPass(!showPass)} style={{ padding: 4 }}>
            <Ionicons name={showPass ? "eye-off-outline" : "eye-outline"} size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>
      </View>
      <InputField label="Confirmar Senha" icon="lock-closed-outline" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Repita a senha" secureTextEntry={!showPass} />
    </>
  );

  const renderStep1 = () => (
    <>
      <Text style={styles.sectionLabel}>Categoria</Text>
      {CATEGORIES.map((c) => (
        <TouchableOpacity
          key={c.value}
          style={[styles.optionCard, category === c.value && styles.optionCardSelected]}
          onPress={() => { setCategory(c.value); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
        >
          <View style={[styles.optionRadio, category === c.value && styles.optionRadioSelected]}>
            {category === c.value && <View style={styles.optionRadioDot} />}
          </View>
          <Text style={[styles.optionText, category === c.value && styles.optionTextSelected]}>{c.label}</Text>
        </TouchableOpacity>
      ))}
      <Text style={[styles.sectionLabel, { marginTop: 16 }]}>Grau Académico</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
        {DEGREES.map((d) => (
          <TouchableOpacity
            key={d}
            style={[styles.chip, degree === d && styles.chipSelected]}
            onPress={() => { setDegree(d); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          >
            <Text style={[styles.chipText, degree === d && styles.chipTextSelected]}>{d}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </>
  );

  const renderStep2 = () => (
    <>
      <InputField label="Instituição de Origem" icon="business-outline" value={institution} onChangeText={setInstitution} placeholder="Ex: Universidade..." />
      <Text style={styles.sectionLabel}>Tipo de Afiliação</Text>
      {AFFILIATIONS.map((a) => (
        <TouchableOpacity
          key={a.value}
          style={[styles.optionCard, affiliation === a.value && styles.optionCardSelected]}
          onPress={() => { setAffiliation(a.value); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
        >
          <View style={[styles.optionRadio, affiliation === a.value && styles.optionRadioSelected]}>
            {affiliation === a.value && <View style={styles.optionRadioDot} />}
          </View>
          <Text style={[styles.optionText, affiliation === a.value && styles.optionTextSelected]}>{a.label}</Text>
        </TouchableOpacity>
      ))}
      <Text style={[styles.sectionLabel, { marginTop: 16 }]}>Eixo Temático (Opcional)</Text>
      {AXES.map((a) => (
        <TouchableOpacity
          key={a.value}
          style={[styles.optionCard, thematicAxis === a.value && styles.optionCardSelected]}
          onPress={() => { setThematicAxis(a.value === thematicAxis ? "" : a.value); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
        >
          <View style={[styles.optionRadio, thematicAxis === a.value && styles.optionRadioSelected]}>
            {thematicAxis === a.value && <View style={styles.optionRadioDot} />}
          </View>
          <Text style={[styles.optionText, thematicAxis === a.value && styles.optionTextSelected]}>{a.label}</Text>
        </TouchableOpacity>
      ))}
    </>
  );

  const renderStep3 = () => (
    <View style={styles.confirmBox}>
      <ConfirmRow label="Nome" value={name} />
      <ConfirmRow label="Email" value={email} />
      <ConfirmRow label="Categoria" value={CATEGORIES.find(c => c.value === category)?.label || "-"} />
      <ConfirmRow label="Grau Académico" value={degree} />
      <ConfirmRow label="Instituição" value={institution} />
      <ConfirmRow label="Afiliação" value={AFFILIATIONS.find(a => a.value === affiliation)?.label || "-"} />
      {thematicAxis && <ConfirmRow label="Eixo Temático" value={AXES.find(a => a.value === thematicAxis)?.label || "-"} />}
      <View style={styles.noteBox}>
        <Ionicons name="information-circle-outline" size={20} color={Colors.accent} />
        <Text style={styles.noteText}>Após o envio, aguarde a aprovação do administrador.</Text>
      </View>
    </View>
  );

  return (
    <LinearGradient colors={[Colors.background, Colors.surface]} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16), paddingBottom: insets.bottom + 34 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.pageTitle}>Criar Conta</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
        <View style={styles.stepsRow}>
          {STEPS.map((s, i) => (
            <Text key={s} style={[styles.stepLabel, i === step && styles.stepLabelActive]}>
              {s}
            </Text>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.stepTitle}>{STEPS[step]}</Text>
          {step === 0 && renderStep0()}
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
        </View>

        <View style={styles.btnRow}>
          {step > 0 && (
            <TouchableOpacity style={styles.backBtnOutline} onPress={handleBack}>
              <Text style={styles.backBtnText}>Anterior</Text>
            </TouchableOpacity>
          )}
          {step < STEPS.length - 1 ? (
            <TouchableOpacity style={[styles.nextBtn, step > 0 && { flex: 1 }]} onPress={handleNext}>
              <Text style={styles.nextBtnText}>Próximo</Text>
              <Ionicons name="chevron-forward" size={18} color="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.nextBtn, { flex: 1 }, loading && { opacity: 0.6 }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Text style={styles.nextBtnText}>Enviar Registo</Text>
                  <Ionicons name="checkmark" size={18} color="#fff" />
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

function InputField({ label, icon, value, onChangeText, placeholder, keyboardType, autoCapitalize, secureTextEntry }: {
  label: string; icon: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; keyboardType?: "email-address" | "default"; autoCapitalize?: "none" | "sentences";
  secureTextEntry?: boolean;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrapper}>
        <Ionicons name={icon as "mail-outline"} size={18} color={Colors.textMuted} style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={Colors.textMuted}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          secureTextEntry={secureTextEntry}
        />
      </View>
    </View>
  );
}

function ConfirmRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.confirmRow}>
      <Text style={styles.confirmLabel}>{label}</Text>
      <Text style={styles.confirmValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, paddingHorizontal: 20 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  pageTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text },
  progressBar: { height: 6, backgroundColor: Colors.surface, borderRadius: 3, marginBottom: 8, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: Colors.primary, borderRadius: 3 },
  stepsRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  stepLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.textMuted, flex: 1, textAlign: "center" },
  stepLabelActive: { color: Colors.primary, fontFamily: "Inter_600SemiBold" },
  card: { backgroundColor: Colors.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 20 },
  stepTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 20 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.textSecondary, marginBottom: 6 },
  inputWrapper: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 12, height: 48,
  },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, color: Colors.text, fontFamily: "Inter_400Regular", fontSize: 14 },
  sectionLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text, marginBottom: 10 },
  optionCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border,
    padding: 14, marginBottom: 8,
  },
  optionCardSelected: { borderColor: Colors.primary, backgroundColor: "rgba(0,200,150,0.08)" },
  optionRadio: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 2, borderColor: Colors.textMuted,
    alignItems: "center", justifyContent: "center", marginRight: 12,
  },
  optionRadioSelected: { borderColor: Colors.primary },
  optionRadioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  optionText: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, flex: 1 },
  optionTextSelected: { color: Colors.text, fontFamily: "Inter_500Medium" },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1,
    borderColor: Colors.border, marginRight: 8, marginBottom: 4,
    backgroundColor: Colors.surface,
  },
  chipSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { color: Colors.textSecondary, fontFamily: "Inter_400Regular", fontSize: 13 },
  chipTextSelected: { color: "#fff", fontFamily: "Inter_600SemiBold" },
  confirmBox: {},
  confirmRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start",
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  confirmLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textMuted, width: 100 },
  confirmValue: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.text, flex: 1, textAlign: "right" },
  noteBox: {
    flexDirection: "row", alignItems: "flex-start",
    backgroundColor: "rgba(245,158,11,0.1)", borderRadius: 10,
    padding: 12, marginTop: 16, gap: 8,
  },
  noteText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.accent },
  btnRow: { flexDirection: "row", gap: 12 },
  backBtnOutline: {
    flex: 1, height: 50, borderRadius: 14,
    borderWidth: 1, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.surface,
  },
  backBtnText: { color: Colors.text, fontFamily: "Inter_600SemiBold", fontSize: 15 },
  nextBtn: {
    flex: 2, height: 50, borderRadius: 14,
    backgroundColor: Colors.primary,
    flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 6,
  },
  nextBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 15 },
});
