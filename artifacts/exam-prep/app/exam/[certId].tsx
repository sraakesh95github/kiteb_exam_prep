import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withSpring,
  FadeIn,
  FadeInDown,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useListQuestions, getListQuestionsQueryKey } from "@workspace/api-client-react";

type AnswerChoice = {
  id: number;
  questionId: number;
  choiceText: string;
  isCorrect: boolean;
  reasoning: string;
  createdAt: string;
};

type Question = {
  id: number;
  certificationId: number;
  questionText: string;
  questionType: "single" | "multi";
  explanation: string;
  createdAt: string;
  choices: AnswerChoice[];
};

type ExamAnswer = {
  questionId: number;
  selectedIds: number[];
  isCorrect: boolean;
};

const CHOICE_LABELS = ["A", "B", "C", "D", "E"];

function ChoiceCard({
  choice,
  label,
  selected,
  submitted,
  onPress,
}: {
  choice: AnswerChoice;
  label: string;
  selected: boolean;
  submitted: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    if (submitted) return;
    scale.value = withSpring(0.97, { duration: 100 }, () => {
      scale.value = withSpring(1, { duration: 100 });
    });
    onPress();
  };

  let bgColor = colors.card;
  let borderColor = colors.border;
  let labelBg = colors.secondary;
  let labelColor = colors.secondaryForeground;
  let textColor = colors.foreground;

  if (submitted) {
    if (choice.isCorrect) {
      bgColor = "#dcfce7";
      borderColor = "#16a34a";
      labelBg = "#16a34a";
      labelColor = "#ffffff";
    } else if (selected && !choice.isCorrect) {
      bgColor = "#fee2e2";
      borderColor = "#dc2626";
      labelBg = "#dc2626";
      labelColor = "#ffffff";
    }
  } else if (selected) {
    borderColor = colors.primary;
    labelBg = colors.primary;
    labelColor = colors.primaryForeground;
  }

  const icon =
    submitted && choice.isCorrect
      ? "check-circle"
      : submitted && selected && !choice.isCorrect
      ? "x-circle"
      : null;

  return (
    <Animated.View style={animStyle}>
      <TouchableOpacity
        activeOpacity={submitted ? 1 : 0.8}
        onPress={handlePress}
        style={[styles.choiceCard, { backgroundColor: bgColor, borderColor }]}
      >
        <View style={[styles.choiceLabel, { backgroundColor: labelBg }]}>
          <Text style={[styles.choiceLabelText, { color: labelColor }]}>{label}</Text>
        </View>
        <View style={styles.choiceRight}>
          <Text style={[styles.choiceText, { color: textColor }]}>{choice.choiceText}</Text>
          {submitted && (
            <Animated.Text
              entering={FadeIn.duration(300)}
              style={[styles.reasoningText, { color: submitted && choice.isCorrect ? "#16a34a" : submitted && selected ? "#dc2626" : colors.mutedForeground }]}
            >
              {choice.reasoning}
            </Animated.Text>
          )}
        </View>
        {icon && (
          <Feather
            name={icon}
            size={20}
            color={choice.isCorrect ? "#16a34a" : "#dc2626"}
          />
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function ExamScreen() {
  const { certId } = useLocalSearchParams<{ certId: string }>();
  const certIdNum = parseInt(certId ?? "0", 10);
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";

  const { data: questions, isLoading } = useListQuestions(certIdNum, {
    query: { enabled: !!certIdNum, queryKey: getListQuestionsQueryKey(certIdNum) },
  });

  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [answers, setAnswers] = useState<ExamAnswer[]>([]);
  const scrollRef = useRef<ScrollView>(null);

  const question = questions?.[questionIndex] as Question | undefined;
  const total = questions?.length ?? 0;
  const isLastQuestion = questionIndex === total - 1;
  const progressPct = total > 0 ? ((questionIndex + 1) / total) * 100 : 0;

  const toggleChoice = useCallback(
    (choiceId: number) => {
      if (submitted) return;
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (question?.questionType === "single") {
          next.clear();
          next.add(choiceId);
        } else {
          if (next.has(choiceId)) next.delete(choiceId);
          else next.add(choiceId);
        }
        return next;
      });
    },
    [submitted, question]
  );

  const handleSubmit = useCallback(() => {
    if (!question || selectedIds.size === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const correctIds = new Set(
      question.choices.filter((c) => c.isCorrect).map((c) => c.id)
    );
    const selectedArr = Array.from(selectedIds);
    const isCorrect =
      selectedArr.length === correctIds.size &&
      selectedArr.every((id) => correctIds.has(id));

    setAnswers((prev) => [
      ...prev,
      { questionId: question.id, selectedIds: selectedArr, isCorrect },
    ]);
    setSubmitted(true);
    setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 100);
  }, [question, selectedIds]);

  const handleNext = useCallback(() => {
    if (isLastQuestion) {
      router.replace({
        pathname: "/result",
        params: {
          certId: String(certIdNum),
          answers: JSON.stringify(answers),
          total: String(total),
        },
      });
    } else {
      setQuestionIndex((i) => i + 1);
      setSelectedIds(new Set());
      setSubmitted(false);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [isLastQuestion, router, certIdNum, answers, total]);

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 + 16 : insets.bottom + 16;

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!questions || questions.length === 0) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <Feather name="alert-circle" size={48} color={colors.mutedForeground} />
        <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No questions yet</Text>
        <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
          Add questions to this certification from the Manage tab
        </Text>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.back()}
        >
          <Text style={[styles.backBtnText, { color: colors.primaryForeground }]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!question) return null;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.topBar, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="x" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <View style={styles.progressContainer}>
          <View style={[styles.progressBg, { backgroundColor: colors.border }]}>
            <Animated.View
              style={[styles.progressFill, { width: `${progressPct}%` as `${number}%`, backgroundColor: colors.primary }]}
            />
          </View>
          <Text style={[styles.progressText, { color: colors.mutedForeground }]}>
            {questionIndex + 1} / {total}
          </Text>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 80 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Question */}
        <Animated.View key={questionIndex} entering={FadeInDown.duration(250).springify()}>
          <View style={styles.questionSection}>
            <View style={[styles.qTypeBadge, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.qTypeText, { color: colors.secondaryForeground }]}>
                {question.questionType === "multi" ? "Select all that apply" : "Single answer"}
              </Text>
            </View>
            <Text style={[styles.questionText, { color: colors.foreground }]}>
              {question.questionText}
            </Text>
          </View>

          {/* Choices */}
          <View style={styles.choicesSection}>
            {question.choices.map((choice, idx) => (
              <ChoiceCard
                key={choice.id}
                choice={choice}
                label={CHOICE_LABELS[idx] ?? String(idx + 1)}
                selected={selectedIds.has(choice.id)}
                submitted={submitted}
                onPress={() => toggleChoice(choice.id)}
              />
            ))}
          </View>

          {/* Explanation after submit */}
          {submitted && (
            <Animated.View
              entering={FadeInDown.duration(300).delay(100)}
              style={[styles.explanationCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={styles.explanationHeader}>
                <Feather name="info" size={16} color={colors.primary} />
                <Text style={[styles.explanationTitle, { color: colors.primary }]}>Explanation</Text>
              </View>
              <Text style={[styles.explanationText, { color: colors.foreground }]}>
                {question.explanation}
              </Text>
            </Animated.View>
          )}
        </Animated.View>
      </ScrollView>

      {/* Bottom Action */}
      <View style={[styles.bottomBar, { backgroundColor: colors.background, borderTopColor: colors.border, paddingBottom: bottomPad }]}>
        {!submitted ? (
          <TouchableOpacity
            style={[
              styles.actionBtn,
              { backgroundColor: selectedIds.size > 0 ? colors.primary : colors.muted },
            ]}
            onPress={handleSubmit}
            disabled={selectedIds.size === 0}
            activeOpacity={0.8}
          >
            <Text style={[styles.actionBtnText, { color: selectedIds.size > 0 ? colors.primaryForeground : colors.mutedForeground }]}>
              Check Answer
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            onPress={handleNext}
            activeOpacity={0.8}
          >
            <Text style={[styles.actionBtnText, { color: colors.primaryForeground }]}>
              {isLastQuestion ? "See Results" : "Next Question"}
            </Text>
            <Feather name={isLastQuestion ? "bar-chart-2" : "arrow-right"} size={18} color={colors.primaryForeground} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  progressContainer: { flex: 1, gap: 6 },
  progressBg: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  progressText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    textAlign: "right",
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 24 },
  questionSection: { marginBottom: 24, gap: 12 },
  qTypeBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  qTypeText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
  },
  questionText: {
    fontSize: 19,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 28,
  },
  choicesSection: { gap: 10, marginBottom: 20 },
  choiceCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  choiceLabel: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 1,
  },
  choiceLabelText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  choiceRight: { flex: 1, gap: 6 },
  choiceText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 21,
  },
  reasoningText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
    fontStyle: "italic",
  },
  explanationCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    marginBottom: 16,
  },
  explanationHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  explanationTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  explanationText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 21 },
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 12,
  },
  actionBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  backBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 8 },
  backBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
