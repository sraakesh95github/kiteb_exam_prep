import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import {
  useListCertifications,
  useListCertificationTypes,
  useGetCertificationStats,
  getGetCertificationStatsQueryKey,
} from "@workspace/api-client-react";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { PaywallScreen } from "@/components/PaywallScreen";

type CertWithType = {
  id: number;
  name: string;
  certificationTypeId: number;
  certificationTypeName: string;
  createdAt: string;
};

function CertCard({ cert }: { cert: CertWithType }) {
  const colors = useColors();
  const router = useRouter();
  const { isSubscribed } = useSubscription();
  const [showPaywall, setShowPaywall] = React.useState(false);
  const { data: stats } = useGetCertificationStats(cert.id, {
    query: { enabled: !!cert.id, queryKey: getGetCertificationStatsQueryKey(cert.id) },
  });

  const handleExam = () => {
    if (!isSubscribed) {
      setShowPaywall(true);
      return;
    }
    router.push(`/exam/${cert.id}` as any);
  };

  const handlePractice = () => {
    if (!isSubscribed) {
      setShowPaywall(true);
      return;
    }
    router.push({ pathname: "/practice/[certId]", params: { certId: cert.id, certName: cert.name } } as any);
  };

  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardLeft}>
            <Text style={[styles.certName, { color: colors.foreground }]} numberOfLines={2}>
              {cert.name}
            </Text>
            <View style={[styles.typeBadge, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.typeText, { color: colors.secondaryForeground }]} numberOfLines={1}>
                {cert.certificationTypeName}
              </Text>
            </View>
          </View>
          <View style={styles.statsBlock}>
            {stats ? (
              <>
                <Text style={[styles.statNumber, { color: colors.primary }]}>
                  {stats.totalQuestions}
                </Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
                  {stats.totalQuestions === 1 ? "question" : "questions"}
                </Text>
              </>
            ) : (
              <ActivityIndicator size="small" color={colors.primary} />
            )}
          </View>
        </View>

        <View style={[styles.cardActions, { borderTopColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.secondary }]}
            onPress={handlePractice}
            activeOpacity={0.75}
          >
            <Feather name="zap" size={14} color={colors.primary} />
            <Text style={[styles.actionBtnText, { color: colors.primary }]}>Practice Quiz</Text>
            {!isSubscribed && <Feather name="lock" size={12} color={colors.primary} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            onPress={handleExam}
            activeOpacity={0.75}
          >
            <Feather name="list" size={14} color="#fff" />
            <Text style={[styles.actionBtnTextWhite]}>Question Dump</Text>
            {!isSubscribed && <Feather name="lock" size={12} color="#fff" />}
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={showPaywall} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowPaywall(false)}>
        <PaywallScreen
          onClose={() => setShowPaywall(false)}
          onSuccess={() => setShowPaywall(false)}
        />
      </Modal>
    </>
  );
}

type GroupedCerts = {
  typeId: number;
  typeName: string;
  certs: CertWithType[];
};

export default function CertificationsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { isSubscribed } = useSubscription();

  const { data: certs, isLoading, refetch } = useListCertifications(undefined, {
    query: { queryKey: ["listCertifications"] },
  });

  const grouped: GroupedCerts[] = React.useMemo(() => {
    if (!certs) return [];
    const map = new Map<number, GroupedCerts>();
    for (const cert of certs) {
      if (!map.has(cert.certificationTypeId)) {
        map.set(cert.certificationTypeId, {
          typeId: cert.certificationTypeId,
          typeName: cert.certificationTypeName,
          certs: [],
        });
      }
      map.get(cert.certificationTypeId)!.certs.push(cert as CertWithType);
    }
    return Array.from(map.values()).sort((a, b) => a.typeName.localeCompare(b.typeName));
  }, [certs]);

  const renderItem = useCallback(
    ({ item }: { item: GroupedCerts }) => (
      <View key={item.typeId} style={styles.group}>
        <View style={styles.groupHeader}>
          <View style={[styles.groupDot, { backgroundColor: colors.primary }]} />
          <Text style={[styles.groupTitle, { color: colors.mutedForeground }]}>
            {item.typeName.toUpperCase()}
          </Text>
        </View>
        {item.certs.map((cert) => (
          <CertCard key={cert.id} cert={cert} />
        ))}
      </View>
    ),
    [colors]
  );

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.background }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Certifications</Text>
            <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
              Choose a certification to study
            </Text>
          </View>
          {!isSubscribed && (
            <View style={[styles.freeBadge, { backgroundColor: colors.primary + "14" }]}>
              <Feather name="lock" size={12} color={colors.primary} />
              <Text style={[styles.freeBadgeText, { color: colors.primary }]}>Free Plan</Text>
            </View>
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !certs || certs.length === 0 ? (
        <View style={styles.centered}>
          <Feather name="book-open" size={48} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No certifications yet</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            Go to the Manage tab to add certifications and questions
          </Text>
        </View>
      ) : (
        <FlatList
          data={grouped}
          keyExtractor={(item) => String(item.typeId)}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottomPad + 100 },
          ]}
          scrollEnabled={grouped.length > 0}
          showsVerticalScrollIndicator={false}
          onRefresh={refetch}
          refreshing={isLoading}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 0,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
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
  freeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginTop: 6,
  },
  freeBadgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  group: {
    marginBottom: 24,
  },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  groupDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  groupTitle: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1.2,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  cardLeft: {
    flex: 1,
    gap: 8,
  },
  certName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 20,
  },
  typeBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  statsBlock: { alignItems: "center" },
  statNumber: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    lineHeight: 26,
  },
  statLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  actionBtnTextWhite: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
