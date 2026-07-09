import React, { useState, useRef, useEffect, useCallback } from "react";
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

const QUIZ_QUESTION_COUNT = 10;
const SECONDS_PER_QUESTION = 60;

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

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function TimerBar({ secondsLeft, total }: { secondsLeft: number; total: number }) {
  const colors = useColors();
  const pct = secondsLeft / total;
  const barColor = pct > 0.5 ? colors.primary : pct > 0.25 ? "#f59e0b" : "#ef4444";

  return (
    <View style={[timerStyles.track, { backgroundColor: colors.border }]}>
      <Animated.View
        style={[
          timerStyles.fill,
          { backgroundColor: barColor, width: `${pct * 100}%` },
        ]}
      />
    </View>
  );
}

const timerStyles = StyleSheet.create({
  track: { height: 4, borderRadius: 2, overflow: "hidden", marginBottom: 8 },
  fill: { height: "100%", borderRadius: 2 },
});

export default function PracticeQuizScreen() {
  const { certId, certName } = useLocalSearchParams<{ certId: string; certName: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isWeb = Platform.OS === "web";

  const [quizQuestions, setQuizQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [answers, setAnswers] = useState<{ questionId: number; selectedIds: number[]; isCorrect: boolean }[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_PER_QUESTION);
  const [timedOut, setTimedOut] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const revealProgress = useSharedValue(0);

  const { data: allQuestions, isLoading } = useListQuestions(
    { id: Number(certId) },
    { query: { queryKey: getListQuestionsQueryKey({ id: Number(certId) }) } }
  );

  useEffect(() => {
    if (allQuestions && allQuestions.length > 0 && quizQuestions.length === 0) {
      const shuffled = shuffleArray(allQuestions as Question[]);
      setQuizQuestions(shuffled.slice(0, QUIZ_QUESTION_COUNT));
    }
  }, [allQuestions]);

  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSecondsLeft(SECONDS_PER_QUESTION);
    setTimedOut(false);
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current!);
          setTimedOut(true);
          setRevealed(true);
          revealProgress.value = withTiming(1, { duration: 350 });
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    if (quizQuestions.length > 0 && !revealed) {
      startTimer();
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [currentIdx, quizQuestions.length]);

  const question = quizQuestions[currentIdx];
  const correctIds = question?.choices.filter((c) => c.isCorrect).map((c) => c.id) ?? [];

  const toggleChoice = (id: number) => {
    if (revealed) return;
    if (question?.questionType === "single") {
      setSelectedIds([id]);
    } else {
      setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
    }
    Haptics.selectionAsync().catch(() => {});
  };

  const handleReveal = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    const isCorrect = correctIds.length > 0 &&
      correctIds.every((id) => selectedIds.includes(id)) &&
      selectedIds.every((id) => correctIds.includes(id));
    setRevealed(true);
    revealProgress.value = withTiming(1, { duration: 350 });
    Haptics.notificationAsync(isCorrect ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const handleNext = () => {
    const isCorrect = !timedOut && correctIds.length > 0 &&
      correctIds.every((id) => selectedIds.includes(id)) &&
      selectedIds.every((id) => correctIds.includes(id));

    const newAnswers = [...answers, { questionId: question.id, selectedIds, isCorrect }];
    setAnswers(newAnswers);

    if (currentIdx + 1 >= quizQuestions.length) {
      const score = newAnswers.filter((a) => a.isCorrect).length;
      router.replace({
        pathname: "/result",
        params: {
          certId,
          certName: certName ?? certId,
          score: String(score),
          total: String(quizQuestions.length),
          mode: "practice",
          answers: JSON.stringify(newAnswers),
          questions: JSON.stringify(quizQuestions),
        },
      });
    } else {
      setCurrentIdx(currentIdx + 1);
      setSelectedIds([]);
      setRevealed(false);
      setTimedOut(false);
      revealProgress.value = 0;
    }
  };

  const revealAnim = useAnimatedStyle(() => ({ opacity: revealProgress.value }));
  const topPad = isWeb ? 67 : insets.top;

  if (isLoading || quizQuestions.length === 0) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Preparing quiz...</Text>
      </View>
    );
  }

  const canReveal = question.questionType === "single" ? selectedIds.length === 1 : selectedIds.length > 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="x" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
        <View style={styles.progressInfo}>
          <Text style={[styles.progressText, { color: colors.mutedForeground }]}>
            {currentIdx + 1} / {quizQuestions.length}
          </Text>
          <View style={[styles.timerBadge, { backgroundColor: secondsLeft <= 15 ? "#ef444420" : colors.secondary }]}>
            <Feather name="clock" size={12} color={secondsLeft <= 15 ? "#ef4444" : colors.primary} />
            <Text style={[styles.timerText, { color: secondsLeft <= 15 ? "#ef4444" : colors.primary }]}>
              {secondsLeft}s
            </Text>
          </View>
        </View>
        <View style={styles.topBarRight}>
          <Text style={[styles.modeLabel, { color: colors.primary }]}>Practice</Text>
        </View>
      </View>

      <View style={[styles.progressBarWrap, { paddingHorizontal: 16 }]}>
        <TimerBar secondsLeft={secondsLeft} total={SECONDS_PER_QUESTION} />
        <View style={[styles.questionProgress, { backgroundColor: colors.border }]}>
          <View style={[styles.questionProgressFill, {
            backgroundColor: colors.primary,
            width: `${((currentIdx + 1) / quizQuestions.length) * 100}%`
          }]} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(280)}>
          <View style={[styles.questionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {timedOut && (
              <View style={[styles.timeoutBanner, { backgroundColor: "#ef444415" }]}>
                <Feather name="clock" size={14} color="#ef4444" />
                <Text style={[styles.timeoutText, { color: "#ef4444" }]}>Time's up!</Text>
              </View>
            )}
            <View style={[styles.typePill, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.typePillText, { color: colors.secondaryForeground }]}>
                {question.questionType === "multi" ? "Select all that apply" : "Single choice"}
              </Text>
            </View>
            <Text style={[styles.questionText, { color: colors.foreground }]}>
              {question.questionText}
            </Text>
          </View>

          <View style={styles.choices}>
            {question.choices.map((choice, idx) => {
              const isSelected = selectedIds.includes(choice.id);
              const isCorrect = choice.isCorrect;
              let bg = colors.card;
              let borderColor = colors.border;
              let checkColor = colors.mutedForeground;

              if (revealed || timedOut) {
                if (isCorrect) { bg = "#16a34a18"; borderColor = "#16a34a"; checkColor = "#16a34a"; }
                else if (isSelected && !isCorrect) { bg = "#ef444418"; borderColor = "#ef4444"; checkColor = "#ef4444"; }
              } else if (isSelected) {
                borderColor = colors.primary;
                bg = colors.primary + "12";
              }

              return (
                <TouchableOpacity
                  key={choice.id}
                  style={[styles.choiceCard, { backgroundColor: bg, borderColor }]}
                  onPress={() => toggleChoice(choice.id)}
                  activeOpacity={revealed ? 1 : 0.75}
                >
                  <View style={styles.choiceTop}>
                    <View style={[styles.choiceIndex, { backgroundColor: colors.secondary }]}>
                      <Text style={[styles.choiceIndexText, { color: colors.secondaryForeground }]}>
                        {String.fromCharCode(65 + idx)}
                      </Text>
                    </View>
                    <Text style={[styles.choiceText, { color: colors.foreground }]}>
                      {choice.choiceText}
                    </Text>
                    {(revealed || timedOut) ? (
                      isCorrect ? <Feather name="check-circle" size={18} color="#16a34a" />
                        : isSelected ? <Feather name="x-circle" size={18} color="#ef4444" />
                        : null
                    ) : isSelected ? (
                      <Feather name="check-circle" size={18} color={colors.primary} />
                    ) : null}
                  </View>

                  {(revealed || timedOut) && (
                    <Animated.View style={[styles.reasoning, revealAnim]}>
                      <Text style={[styles.reasoningText, { color: colors.mutedForeground }]}>
                        {choice.reasoning}
                      </Text>
                    </Animated.View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {(revealed || timedOut) && (
            <Animated.View entering={FadeIn.duration(300)} style={[styles.explanationCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.explanationHeader}>
                <Feather name="info" size={14} color={colors.primary} />
                <Text style={[styles.explanationLabel, { color: colors.primary }]}>Explanation</Text>
              </View>
              <Text style={[styles.explanationText, { color: colors.foreground }]}>
                {question.explanation}
              </Text>
            </Animated.View>
          )}
        </Animated.View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
        {!revealed && !timedOut ? (
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: canReveal ? colors.primary : colors.border }]}
            onPress={handleReveal}
            disabled={!canReveal}
            activeOpacity={0.85}
          >
            <Text style={[styles.actionBtnText, { color: canReveal ? "#fff" : colors.mutedForeground }]}>
              Check Answer
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            onPress={handleNext}
            activeOpacity={0.85}
          >
            <Text style={styles.actionBtnText}>
              {currentIdx + 1 >= quizQuestions.length ? "See Results" : "Next Question"}
            </Text>
            <Feather name="arrow-right" size={18} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 12,
  },
  progressInfo: { flex: 1, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 },
  progressText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  timerBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  timerText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  topBarRight: { width: 40, alignItems: "flex-end" },
  modeLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  progressBarWrap: { gap: 4, marginBottom: 8 },
  questionProgress: { height: 3, borderRadius: 2, overflow: "hidden" },
  questionProgressFill: { height: "100%", borderRadius: 2 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 32 },
  questionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 12,
    marginBottom: 4,
  },
  timeoutBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  timeoutText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  typePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  typePillText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  questionText: { fontSize: 16, fontFamily: "Inter_500Medium", lineHeight: 24 },
  choices: { gap: 10 },
  choiceCard: { borderRadius: 12, borderWidth: 1, padding: 14, gap: 10 },
  choiceTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  choiceIndex: {
    width: 26, height: 26, borderRadius: 8,
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  choiceIndexText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  choiceText: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  reasoning: { paddingLeft: 36 },
  reasoningText: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18, fontStyle: "italic" },
  explanationCard: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 8 },
  explanationHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  explanationLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },
  explanationText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  bottomBar: { paddingHorizontal: 16, paddingTop: 12 },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
  },
  actionBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
