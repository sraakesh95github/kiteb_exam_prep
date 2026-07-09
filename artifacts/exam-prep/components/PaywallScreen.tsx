import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Linking,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useUser } from "@clerk/expo";
import { useColors } from "@/hooks/useColors";
import {
  useListSubscriptionPlans,
  useCreateCheckoutSession,
  getListSubscriptionPlansQueryKey,
} from "@workspace/api-client-react";
import { useSubscription } from "@/contexts/SubscriptionContext";

type PlanKey = string;

const INTERVAL_LABELS: Record<string, string> = {
  month_1: "Monthly",
  month_3: "Quarterly",
  year_1: "Annual",
};

function getPlanLabel(interval: string | null | undefined, intervalCount: number | null | undefined, nickname: string): string {
  if (interval && intervalCount) {
    const key = `${interval}_${intervalCount}`;
    return INTERVAL_LABELS[key] ?? nickname;
  }
  return nickname;
}

function formatPrice(unitAmount: number | null | undefined, interval: string | null | undefined, intervalCount: number | null | undefined): string {
  if (unitAmount == null) return "";
  const dollars = unitAmount / 100;
  const fmt = `$${dollars % 1 === 0 ? dollars.toFixed(0) : dollars.toFixed(2)}`;
  if (!interval) return fmt;
  const suffix = intervalCount === 1 ? `/${interval}` : intervalCount === 3 ? "/quarter" : `/${interval}`;
  return `${fmt}${suffix}`;
}

function getBestValue(interval: string | null | undefined, intervalCount: number | null | undefined): string | null {
  if (interval === "year") return "Best Value";
  if (interval === "month" && intervalCount === 3) return "Save 17%";
  return null;
}

export function PaywallScreen({ onClose, onSuccess }: { onClose?: () => void; onSuccess?: () => void }) {
  const colors = useColors();
  const { user } = useUser();
  const { refetch: refetchSubscription } = useSubscription();
  const [selectedPriceId, setSelectedPriceId] = useState<PlanKey | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);

  const { data: plansData, isLoading: plansLoading } = useListSubscriptionPlans({
    query: { queryKey: getListSubscriptionPlansQueryKey() },
  });

  const { mutateAsync: createCheckout } = useCreateCheckoutSession();

  const plans = plansData?.plans ?? [];
  const email = user?.emailAddresses[0]?.emailAddress;

  const handleSubscribe = async () => {
    if (!selectedPriceId) return;
    setCheckingOut(true);
    try {
      const result = await createCheckout({ data: { priceId: selectedPriceId, email } });
      if (result.url) {
        await Linking.openURL(result.url);
        setTimeout(() => {
          refetchSubscription();
          onSuccess?.();
        }, 2000);
      }
    } catch (err) {
      console.error("Checkout error:", err);
    } finally {
      setCheckingOut(false);
    }
  };

  const features = [
    { icon: "zap", text: "Timed Practice Quizzes" },
    { icon: "list", text: "Full Question Dumps" },
    { icon: "bar-chart-2", text: "Detailed Score Breakdown" },
    { icon: "refresh-cw", text: "Unlimited Retakes" },
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {onClose && (
        <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Feather name="x" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
      )}

      <View style={styles.hero}>
        <View style={[styles.iconCircle, { backgroundColor: colors.primary + "18" }]}>
          <Feather name="award" size={40} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.foreground }]}>Shaghaf ExamPrep Pro</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Pass your certification on the first try
        </Text>
      </View>

      <View style={[styles.featuresCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {features.map((f, i) => (
          <View key={f.icon} style={[styles.featureRow, i < features.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
            <View style={[styles.featureIconWrap, { backgroundColor: colors.primary + "14" }]}>
              <Feather name={f.icon as any} size={16} color={colors.primary} />
            </View>
            <Text style={[styles.featureText, { color: colors.foreground }]}>{f.text}</Text>
            <Feather name="check" size={16} color={colors.primary} />
          </View>
        ))}
      </View>

      <Text style={[styles.plansLabel, { color: colors.mutedForeground }]}>CHOOSE A PLAN</Text>

      {plansLoading ? (
        <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 24 }} />
      ) : plans.length === 0 ? (
        <View style={[styles.noPlanCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.noPlanText, { color: colors.mutedForeground }]}>Plans coming soon</Text>
        </View>
      ) : (
        <View style={styles.plansStack}>
          {plans.map((plan) => {
            const label = getPlanLabel(plan.interval, plan.intervalCount, plan.nickname);
            const price = formatPrice(plan.unitAmount, plan.interval, plan.intervalCount);
            const badge = getBestValue(plan.interval, plan.intervalCount);
            const selected = selectedPriceId === plan.priceId;

            return (
              <TouchableOpacity
                key={plan.priceId}
                style={[
                  styles.planCard,
                  { backgroundColor: colors.card, borderColor: selected ? colors.primary : colors.border },
                  selected && { borderWidth: 2 },
                ]}
                onPress={() => setSelectedPriceId(plan.priceId)}
                activeOpacity={0.85}
              >
                <View style={[styles.radioOuter, { borderColor: selected ? colors.primary : colors.border }]}>
                  {selected && <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />}
                </View>
                <View style={styles.planInfo}>
                  <Text style={[styles.planLabel, { color: colors.foreground }]}>{label}</Text>
                  <Text style={[styles.planPrice, { color: colors.mutedForeground }]}>{price}</Text>
                </View>
                {badge && (
                  <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.badgeText, { color: "#fff" }]}>{badge}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <TouchableOpacity
        style={[
          styles.subscribeBtn,
          { backgroundColor: selectedPriceId ? colors.primary : colors.border },
        ]}
        onPress={handleSubscribe}
        disabled={!selectedPriceId || checkingOut}
        activeOpacity={0.85}
      >
        {checkingOut ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.subscribeBtnText}>
            {selectedPriceId ? "Start Subscription" : "Select a Plan"}
          </Text>
        )}
      </TouchableOpacity>

      <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
        Flashcards are always free. Cancel anytime from account settings.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingBottom: 48 },
  closeBtn: { alignSelf: "flex-end", marginBottom: 8 },
  hero: { alignItems: "center", gap: 10, marginBottom: 28, marginTop: 8 },
  iconCircle: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 26, fontFamily: "Inter_700Bold" },
  subtitle: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  featuresCard: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 24,
    overflow: "hidden",
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  featureIconWrap: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  featureText: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  plansLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1.2, marginBottom: 10 },
  noPlanCard: { borderRadius: 12, borderWidth: 1, padding: 20, alignItems: "center" },
  noPlanText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  plansStack: { gap: 10, marginBottom: 24 },
  planCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioInner: { width: 10, height: 10, borderRadius: 5 },
  planInfo: { flex: 1 },
  planLabel: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  planPrice: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  subscribeBtn: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 14,
  },
  subscribeBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  disclaimer: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 18 },
});
