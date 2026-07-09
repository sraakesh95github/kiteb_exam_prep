import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

type ExamAnswer = {
  questionId: number;
  selectedIds: number[];
  isCorrect: boolean;
};

export default function ResultScreen() {
  const { certId, answers: answersJson, total } = useLocalSearchParams<{
    certId: string;
    answers: string;
    total: string;
  }>();
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";

  const answers: ExamAnswer[] = useMemo(() => {
    try {
      return JSON.parse(answersJson ?? "[]");
    } catch {
      return [];
    }
  }, [answersJson]);

  const totalNum = parseInt(total ?? "0", 10);
  const score = answers.filter((a) => a.isCorrect).length;
  const pct = totalNum > 0 ? Math.round((score / totalNum) * 100) : 0;
  const passed = pct >= 70;

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 + 16 : insets.bottom + 16;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: topPad + 24, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Score Circle */}
        <Animated.View entering={ZoomIn.duration(400).springify()} style={styles.scoreSection}>
          <View
            style={[
              styles.scoreCircle,
              { borderColor: passed ? "#16a34a" : "#dc2626", backgroundColor: colors.card },
            ]}
          >
            <Text style={[styles.scoreNumber, { color: passed ? "#16a34a" : "#dc2626" }]}>
              {score}/{totalNum}
            </Text>
            <Text style={[styles.scorePct, { color: colors.mutedForeground }]}>{pct}%</Text>
          </View>
          <View
            style={[
              styles.passBadge,
              { backgroundColor: passed ? "#dcfce7" : "#fee2e2" },
            ]}
          >
            <Feather
              name={passed ? "check-circle" : "x-circle"}
              size={16}
              color={passed ? "#16a34a" : "#dc2626"}
            />
            <Text style={[styles.passBadgeText, { color: passed ? "#16a34a" : "#dc2626" }]}>
              {passed ? "Passed" : "Not Passed"}
            </Text>
          </View>
          <Text style={[styles.resultSubtitle, { color: colors.mutedForeground }]}>
            {passed
              ? "Excellent work! You are well prepared."
              : "Keep studying and try again. You'll get there."}
          </Text>
        </Animated.View>

        {/* Question breakdown */}
        <Animated.View entering={FadeInDown.duration(300).delay(200)} style={styles.breakdownSection}>
          <Text style={[styles.breakdownTitle, { color: colors.foreground }]}>Question Breakdown</Text>
          {answers.map((answer, idx) => (
            <View
              key={answer.questionId}
              style={[
                styles.answerRow,
                {
                  backgroundColor: colors.card,
                  borderColor: answer.isCorrect ? "#16a34a" : "#dc2626",
                },
              ]}
            >
              <View style={[styles.qNumBadge, { backgroundColor: answer.isCorrect ? "#dcfce7" : "#fee2e2" }]}>
                <Text style={[styles.qNumText, { color: answer.isCorrect ? "#16a34a" : "#dc2626" }]}>
                  {idx + 1}
                </Text>
              </View>
              <Text style={[styles.answerRowText, { color: colors.mutedForeground }]}>
                Question {idx + 1}
              </Text>
              <Feather
                name={answer.isCorrect ? "check-circle" : "x-circle"}
                size={20}
                color={answer.isCorrect ? "#16a34a" : "#dc2626"}
              />
            </View>
          ))}
        </Animated.View>
      </ScrollView>

      {/* Buttons */}
      <View style={[styles.bottomBar, { backgroundColor: colors.background, borderTopColor: colors.border, paddingBottom: bottomPad }]}>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.secondary }]}
          onPress={() => router.replace(`/exam/${certId}`)}
          activeOpacity={0.8}
        >
          <Feather name="refresh-cw" size={16} color={colors.secondaryForeground} />
          <Text style={[styles.btnText, { color: colors.secondaryForeground }]}>Retake</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.primary, flex: 1.5 }]}
          onPress={() => router.replace("/")}
          activeOpacity={0.8}
        >
          <Feather name="list" size={16} color={colors.primaryForeground} />
          <Text style={[styles.btnText, { color: colors.primaryForeground }]}>All Certifications</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, alignItems: "center" },
  scoreSection: { alignItems: "center", gap: 16, marginBottom: 32, width: "100%" },
  scoreCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  scoreNumber: {
    fontSize: 34,
    fontFamily: "Inter_700Bold",
    lineHeight: 40,
  },
  scorePct: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  passBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  passBadgeText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  resultSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  breakdownSection: { width: "100%", gap: 8 },
  breakdownTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 4,
  },
  answerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  qNumBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  qNumText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  answerRowText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  bottomBar: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  btn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  btnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
