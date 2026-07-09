import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Switch,
  Platform,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import {
  useListCertificationTypes,
  useCreateCertificationType,
  useListCertifications,
  useCreateCertification,
  useCreateQuestion,
  getListCertificationTypesQueryKey,
  getListCertificationsQueryKey,
  getListQuestionsQueryKey,
} from "@workspace/api-client-react";

type Choice = { choiceText: string; isCorrect: boolean; reasoning: string };

function SectionHeader({
  title,
  expanded,
  onToggle,
}: {
  title: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      style={[styles.sectionHeader, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onToggle}
      activeOpacity={0.8}
    >
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
      <Feather name={expanded ? "chevron-up" : "chevron-down"} size={20} color={colors.mutedForeground} />
    </TouchableOpacity>
  );
}

function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        multiline={multiline}
        style={[
          styles.input,
          { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border },
          multiline && styles.inputMulti,
        ]}
      />
    </View>
  );
}

function AddCertTypeSection() {
  const colors = useColors();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const { mutate, isPending } = useCreateCertificationType();

  const handleSubmit = () => {
    if (!name.trim()) return;
    mutate(
      { data: { name: name.trim() } },
      {
        onSuccess: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setName("");
          queryClient.invalidateQueries({ queryKey: getListCertificationTypesQueryKey() });
        },
      }
    );
  };

  return (
    <View style={styles.sectionBody}>
      <InputField label="Type Name" value={name} onChangeText={setName} placeholder="e.g. Cloud Computing" />
      <TouchableOpacity
        style={[styles.submitBtn, { backgroundColor: name.trim() ? colors.primary : colors.muted }]}
        onPress={handleSubmit}
        disabled={!name.trim() || isPending}
        activeOpacity={0.8}
      >
        {isPending ? (
          <ActivityIndicator size="small" color={colors.primaryForeground} />
        ) : (
          <Text style={[styles.submitBtnText, { color: name.trim() ? colors.primaryForeground : colors.mutedForeground }]}>
            Add Type
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

function AddCertificationSection() {
  const colors = useColors();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [typeId, setTypeId] = useState<number | null>(null);
  const { data: types } = useListCertificationTypes();
  const { mutate, isPending } = useCreateCertification();

  const handleSubmit = () => {
    if (!name.trim() || !typeId) return;
    mutate(
      { data: { name: name.trim(), certificationTypeId: typeId } },
      {
        onSuccess: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setName("");
          setTypeId(null);
          queryClient.invalidateQueries({ queryKey: getListCertificationsQueryKey() });
        },
      }
    );
  };

  return (
    <View style={styles.sectionBody}>
      <InputField label="Certification Name" value={name} onChangeText={setName} placeholder="e.g. AWS Solutions Architect" />
      <View style={styles.fieldWrap}>
        <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Certification Type</Text>
        {!types || types.length === 0 ? (
          <Text style={[styles.helpText, { color: colors.mutedForeground }]}>Add a certification type first</Text>
        ) : (
          <View style={styles.typeChips}>
            {types.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.chip,
                  {
                    backgroundColor: typeId === t.id ? colors.primary : colors.secondary,
                    borderColor: typeId === t.id ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setTypeId(t.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, { color: typeId === t.id ? colors.primaryForeground : colors.secondaryForeground }]}>
                  {t.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
      <TouchableOpacity
        style={[styles.submitBtn, { backgroundColor: name.trim() && typeId ? colors.primary : colors.muted }]}
        onPress={handleSubmit}
        disabled={!name.trim() || !typeId || isPending}
        activeOpacity={0.8}
      >
        {isPending ? (
          <ActivityIndicator size="small" color={colors.primaryForeground} />
        ) : (
          <Text style={[styles.submitBtnText, { color: name.trim() && typeId ? colors.primaryForeground : colors.mutedForeground }]}>
            Add Certification
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

function AddQuestionSection() {
  const colors = useColors();
  const queryClient = useQueryClient();
  const [certId, setCertId] = useState<number | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [questionType, setQuestionType] = useState<"single" | "multi">("single");
  const [explanation, setExplanation] = useState("");
  const [choices, setChoices] = useState<Choice[]>([
    { choiceText: "", isCorrect: false, reasoning: "" },
    { choiceText: "", isCorrect: false, reasoning: "" },
    { choiceText: "", isCorrect: false, reasoning: "" },
    { choiceText: "", isCorrect: false, reasoning: "" },
  ]);

  const { data: certsList } = useListCertifications();
  const { mutate, isPending } = useCreateQuestion();

  const updateChoice = useCallback(
    (idx: number, field: keyof Choice, value: string | boolean) => {
      setChoices((prev) => {
        const next = [...prev];
        next[idx] = { ...next[idx], [field]: value };
        if (field === "isCorrect" && questionType === "single" && value === true) {
          return next.map((c, i) => ({ ...c, isCorrect: i === idx }));
        }
        return next;
      });
    },
    [questionType]
  );

  const addChoice = () => {
    if (choices.length >= 6) return;
    setChoices((prev) => [...prev, { choiceText: "", isCorrect: false, reasoning: "" }]);
  };

  const removeChoice = (idx: number) => {
    if (choices.length <= 2) return;
    setChoices((prev) => prev.filter((_, i) => i !== idx));
  };

  const isValid =
    !!certId &&
    questionText.trim().length > 0 &&
    explanation.trim().length > 0 &&
    choices.every((c) => c.choiceText.trim().length > 0 && c.reasoning.trim().length > 0) &&
    choices.some((c) => c.isCorrect);

  const handleSubmit = () => {
    if (!isValid || !certId) return;
    mutate(
      {
        id: certId,
        data: {
          questionText: questionText.trim(),
          questionType,
          explanation: explanation.trim(),
          choices: choices.map((c) => ({
            choiceText: c.choiceText.trim(),
            isCorrect: c.isCorrect,
            reasoning: c.reasoning.trim(),
          })),
        },
      },
      {
        onSuccess: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setQuestionText("");
          setExplanation("");
          setChoices([
            { choiceText: "", isCorrect: false, reasoning: "" },
            { choiceText: "", isCorrect: false, reasoning: "" },
            { choiceText: "", isCorrect: false, reasoning: "" },
            { choiceText: "", isCorrect: false, reasoning: "" },
          ]);
          queryClient.invalidateQueries({ queryKey: getListQuestionsQueryKey(certId) });
        },
      }
    );
  };

  return (
    <View style={styles.sectionBody}>
      <View style={styles.fieldWrap}>
        <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Certification</Text>
        {!certsList || certsList.length === 0 ? (
          <Text style={[styles.helpText, { color: colors.mutedForeground }]}>Add a certification first</Text>
        ) : (
          <View style={styles.typeChips}>
            {certsList.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.chip,
                  {
                    backgroundColor: certId === c.id ? colors.primary : colors.secondary,
                    borderColor: certId === c.id ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setCertId(c.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, { color: certId === c.id ? colors.primaryForeground : colors.secondaryForeground }]} numberOfLines={1}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <View style={styles.fieldWrap}>
        <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Question Type</Text>
        <View style={styles.typeToggle}>
          <TouchableOpacity
            style={[styles.toggleOption, { backgroundColor: questionType === "single" ? colors.primary : colors.secondary }]}
            onPress={() => setQuestionType("single")}
          >
            <Text style={[styles.toggleText, { color: questionType === "single" ? colors.primaryForeground : colors.secondaryForeground }]}>
              Single Choice
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleOption, { backgroundColor: questionType === "multi" ? colors.primary : colors.secondary }]}
            onPress={() => setQuestionType("multi")}
          >
            <Text style={[styles.toggleText, { color: questionType === "multi" ? colors.primaryForeground : colors.secondaryForeground }]}>
              Multi Choice
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <InputField label="Question Text" value={questionText} onChangeText={setQuestionText} placeholder="Enter the question..." multiline />
      <InputField label="Explanation" value={explanation} onChangeText={setExplanation} placeholder="Explain why the answer is correct..." multiline />

      <View style={styles.fieldWrap}>
        <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Answer Choices</Text>
        <Text style={[styles.helpText, { color: colors.mutedForeground }]}>
          Toggle the checkmark to mark correct answers
        </Text>
        {choices.map((choice, idx) => (
          <View key={idx} style={[styles.choiceInputCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.choiceInputHeader}>
              <View style={[styles.choiceLabelBadge, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.choiceLabelText, { color: colors.secondaryForeground }]}>
                  {["A", "B", "C", "D", "E", "F"][idx]}
                </Text>
              </View>
              <View style={[styles.correctToggleRow, { flex: 1 }]}>
                <Text style={[styles.correctLabel, { color: colors.mutedForeground }]}>Correct</Text>
                <Switch
                  value={choice.isCorrect}
                  onValueChange={(v) => updateChoice(idx, "isCorrect", v)}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor={choice.isCorrect ? "#ffffff" : "#f4f3f4"}
                />
              </View>
              {choices.length > 2 && (
                <TouchableOpacity onPress={() => removeChoice(idx)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="trash-2" size={16} color={colors.destructive} />
                </TouchableOpacity>
              )}
            </View>
            <TextInput
              value={choice.choiceText}
              onChangeText={(v) => updateChoice(idx, "choiceText", v)}
              placeholder="Choice text..."
              placeholderTextColor={colors.mutedForeground}
              style={[styles.choiceInput, { color: colors.foreground, borderColor: colors.border }]}
            />
            <TextInput
              value={choice.reasoning}
              onChangeText={(v) => updateChoice(idx, "reasoning", v)}
              placeholder="Why is this correct or incorrect?"
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={[styles.choiceInput, styles.choiceInputReasoning, { color: colors.foreground, borderColor: colors.border }]}
            />
          </View>
        ))}
        {choices.length < 6 && (
          <TouchableOpacity
            style={[styles.addChoiceBtn, { borderColor: colors.border }]}
            onPress={addChoice}
            activeOpacity={0.8}
          >
            <Feather name="plus" size={16} color={colors.primary} />
            <Text style={[styles.addChoiceBtnText, { color: colors.primary }]}>Add Choice</Text>
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity
        style={[styles.submitBtn, { backgroundColor: isValid ? colors.primary : colors.muted }]}
        onPress={handleSubmit}
        disabled={!isValid || isPending}
        activeOpacity={0.8}
      >
        {isPending ? (
          <ActivityIndicator size="small" color={colors.primaryForeground} />
        ) : (
          <Text style={[styles.submitBtnText, { color: isValid ? colors.primaryForeground : colors.mutedForeground }]}>
            Add Question
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

export default function ManageTab() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const [openSection, setOpenSection] = useState<string | null>(null);

  const toggle = (s: string) => setOpenSection((prev) => (prev === s ? null : s));

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 + 16 : insets.bottom + 16;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.background }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Manage</Text>
        <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
          Add certifications and questions
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 100 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <SectionHeader
          title="Add Certification Type"
          expanded={openSection === "type"}
          onToggle={() => toggle("type")}
        />
        {openSection === "type" && <AddCertTypeSection />}

        <View style={styles.sectionGap} />

        <SectionHeader
          title="Add Certification"
          expanded={openSection === "cert"}
          onToggle={() => toggle("cert")}
        />
        {openSection === "cert" && <AddCertificationSection />}

        <View style={styles.sectionGap} />

        <SectionHeader
          title="Add Question"
          expanded={openSection === "question"}
          onToggle={() => toggle("question")}
        />
        {openSection === "question" && <AddQuestionSection />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16 },
  sectionGap: { height: 12 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  sectionBody: {
    paddingTop: 16,
    gap: 16,
  },
  fieldWrap: { gap: 8 },
  fieldLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  inputMulti: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  helpText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  typeChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  typeToggle: {
    flexDirection: "row",
    gap: 8,
  },
  toggleOption: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  toggleText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  choiceInputCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    marginBottom: 8,
  },
  choiceInputHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  choiceLabelBadge: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  choiceLabelText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  correctToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  correctLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  choiceInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  choiceInputReasoning: {
    minHeight: 60,
    textAlignVertical: "top",
  },
  addChoiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  addChoiceBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  submitBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
