import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ScrollView,
  Alert,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  ActivityIndicator,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useUser, useAuth } from "@clerk/expo";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { useCreatePortalSession } from "@workspace/api-client-react";
import { PaywallScreen } from "@/components/PaywallScreen";

function InitialsAvatar({ name, email, size = 72 }: { name: string; email: string; size?: number }) {
  const colors = useColors();
  const initial = (name?.[0] ?? email?.[0] ?? "U").toUpperCase();
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.primary,
        },
      ]}
    >
      <Text style={[styles.avatarInitial, { color: colors.primaryForeground, fontSize: size * 0.4 }]}>
        {initial}
      </Text>
    </View>
  );
}

function EditNameModal({
  visible,
  currentName,
  onClose,
  onSave,
}: {
  visible: boolean;
  currentName: string;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}) {
  const colors = useColors();
  const [name, setName] = useState(currentName);
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      await onSave(name.trim());
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Edit Display Name</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
          <View style={[styles.inputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Feather name="user" size={16} color={colors.mutedForeground} />
            <TextInput
              value={name}
              onChangeText={setName}
              style={[styles.input, { color: colors.foreground }]}
              placeholderTextColor={colors.mutedForeground}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSave}
            />
          </View>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: colors.primary, opacity: name.trim() ? 1 : 0.5 }]}
            onPress={handleSave}
            disabled={!name.trim() || loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
              <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>Save</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function AccountScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const isWeb = Platform.OS === "web";

  const { user, isLoaded } = useUser();
  const { signOut } = useAuth();
  const [showEditName, setShowEditName] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);

  const { isSubscribed, isLoading: subLoading, refetch: refetchSub } = useSubscription();
  const { mutateAsync: createPortal } = useCreatePortalSession();

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  if (!isLoaded || !user) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const email = user.emailAddresses[0]?.emailAddress ?? "";
  const displayName = user.firstName && user.lastName
    ? `${user.firstName} ${user.lastName}`
    : user.firstName ?? email.split("@")[0];
  const isAdmin = (user.publicMetadata as Record<string, unknown>)?.isAdmin === true;

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await signOut();
        },
      },
    ]);
  };

  const handleSaveName = async (name: string) => {
    const parts = name.split(" ");
    const first = parts[0];
    const last = parts.slice(1).join(" ") || undefined;
    await user.update({ firstName: first, ...(last ? { lastName: last } : {}) });
  };

  const handleManageBilling = async () => {
    setPortalLoading(true);
    try {
      const result = await createPortal({});
      if (result.url) {
        await Linking.openURL(result.url);
        setTimeout(() => refetchSub(), 2000);
      }
    } catch {
      Alert.alert("Error", "Could not open billing portal. Please try again.");
    } finally {
      setPortalLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Account</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottomPad + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile card */}
        <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.profileTop}>
            <InitialsAvatar name={displayName} email={email} size={72} />
            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text style={[styles.displayName, { color: colors.foreground }]} numberOfLines={1}>
                  {displayName}
                </Text>
                <TouchableOpacity
                  onPress={() => setShowEditName(true)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Feather name="edit-2" size={14} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.emailText, { color: colors.mutedForeground }]} numberOfLines={1}>
                {email}
              </Text>
              {isAdmin && (
                <View style={[styles.adminBadge, { backgroundColor: colors.primary + "20" }]}>
                  <Feather name="shield" size={11} color={colors.primary} />
                  <Text style={[styles.adminBadgeText, { color: colors.primary }]}>Admin</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Section: Account */}
        <View style={styles.sectionHeader}>
          <View style={[styles.groupDot, { backgroundColor: colors.primary }]} />
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ACCOUNT</Text>
        </View>

        <View style={[styles.menuCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setShowEditName(true)}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: colors.secondary }]}>
              <Feather name="user" size={16} color={colors.primary} />
            </View>
            <View style={styles.menuLabel}>
              <Text style={[styles.menuRowTitle, { color: colors.foreground }]}>Display Name</Text>
              <Text style={[styles.menuRowValue, { color: colors.mutedForeground }]} numberOfLines={1}>
                {displayName}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>

          <View style={[styles.menuSeparator, { backgroundColor: colors.border }]} />

          <View style={styles.menuRow}>
            <View style={[styles.menuIconWrap, { backgroundColor: colors.secondary }]}>
              <Feather name="mail" size={16} color={colors.primary} />
            </View>
            <View style={styles.menuLabel}>
              <Text style={[styles.menuRowTitle, { color: colors.foreground }]}>Email</Text>
              <Text style={[styles.menuRowValue, { color: colors.mutedForeground }]} numberOfLines={1}>
                {email}
              </Text>
            </View>
          </View>
        </View>

        {/* Section: Subscription */}
        <View style={styles.sectionHeader}>
          <View style={[styles.groupDot, { backgroundColor: "#f59e0b" }]} />
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>SUBSCRIPTION</Text>
        </View>

        <View style={[styles.menuCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.menuRow}>
            <View style={[styles.menuIconWrap, { backgroundColor: isSubscribed ? "#16a34a18" : colors.secondary }]}>
              <Feather name="award" size={16} color={isSubscribed ? "#16a34a" : colors.mutedForeground} />
            </View>
            <View style={styles.menuLabel}>
              <Text style={[styles.menuRowTitle, { color: colors.foreground }]}>
                {subLoading ? "Checking..." : isSubscribed ? "Shaghaf ExamPrep Pro" : "Free Plan"}
              </Text>
              <Text style={[styles.menuRowValue, { color: colors.mutedForeground }]}>
                {isSubscribed ? "Active subscription" : "Flashcards only · Upgrade for quizzes"}
              </Text>
            </View>
            {subLoading && <ActivityIndicator size="small" color={colors.primary} />}
          </View>

          <View style={[styles.menuSeparator, { backgroundColor: colors.border }]} />

          {isSubscribed ? (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={handleManageBilling}
              activeOpacity={0.7}
              disabled={portalLoading}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: colors.secondary }]}>
                <Feather name="credit-card" size={16} color={colors.primary} />
              </View>
              <View style={styles.menuLabel}>
                <Text style={[styles.menuRowTitle, { color: colors.foreground }]}>Manage Billing</Text>
                <Text style={[styles.menuRowValue, { color: colors.mutedForeground }]}>Cancel or change plan</Text>
              </View>
              {portalLoading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Feather name="external-link" size={16} color={colors.mutedForeground} />
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => setShowPaywall(true)}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: colors.primary + "18" }]}>
                <Feather name="zap" size={16} color={colors.primary} />
              </View>
              <View style={styles.menuLabel}>
                <Text style={[styles.menuRowTitle, { color: colors.primary }]}>Upgrade to Pro</Text>
                <Text style={[styles.menuRowValue, { color: colors.mutedForeground }]}>From $5/month</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Section: App */}
        <View style={styles.sectionHeader}>
          <View style={[styles.groupDot, { backgroundColor: colors.secondary }]} />
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>APP</Text>
        </View>

        <View style={[styles.menuCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.menuRow}>
            <View style={[styles.menuIconWrap, { backgroundColor: colors.secondary }]}>
              <Feather name="book-open" size={16} color={colors.primary} />
            </View>
            <View style={styles.menuLabel}>
              <Text style={[styles.menuRowTitle, { color: colors.foreground }]}>Shaghaf ExamPrep</Text>
              <Text style={[styles.menuRowValue, { color: colors.mutedForeground }]}>Version 1.0</Text>
            </View>
          </View>

          {isAdmin && (
            <>
              <View style={[styles.menuSeparator, { backgroundColor: colors.border }]} />
              <View style={styles.menuRow}>
                <View style={[styles.menuIconWrap, { backgroundColor: colors.primary + "20" }]}>
                  <Feather name="shield" size={16} color={colors.primary} />
                </View>
                <View style={styles.menuLabel}>
                  <Text style={[styles.menuRowTitle, { color: colors.foreground }]}>Admin Access</Text>
                  <Text style={[styles.menuRowValue, { color: colors.mutedForeground }]}>
                    You have access to the Manage tab
                  </Text>
                </View>
              </View>
            </>
          )}
        </View>

        {/* Sign out */}
        <TouchableOpacity
          style={[styles.signOutBtn, { borderColor: colors.destructive + "40" }]}
          onPress={handleSignOut}
          activeOpacity={0.8}
        >
          <Feather name="log-out" size={18} color={colors.destructive} />
          <Text style={[styles.signOutText, { color: colors.destructive }]}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <EditNameModal
        visible={showEditName}
        currentName={displayName}
        onClose={() => setShowEditName(false)}
        onSave={handleSaveName}
      />

      <Modal visible={showPaywall} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowPaywall(false)}>
        <PaywallScreen
          onClose={() => setShowPaywall(false)}
          onSuccess={() => { setShowPaywall(false); refetchSub(); }}
        />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { alignItems: "center", justifyContent: "center" },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerTitle: { fontSize: 28, fontFamily: "Inter_700Bold" },
  profileCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 24,
    marginTop: 8,
  },
  profileTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  avatarInitial: { fontFamily: "Inter_700Bold" },
  profileInfo: { flex: 1, gap: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  displayName: { fontSize: 18, fontFamily: "Inter_700Bold", flex: 1 },
  emailText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 4,
  },
  adminBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  groupDot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1.2 },
  menuCard: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 24,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  menuIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  menuLabel: { flex: 1 },
  menuRowTitle: { fontSize: 15, fontFamily: "Inter_500Medium" },
  menuRowValue: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  menuSeparator: { height: 1, marginLeft: 60 },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 4,
    marginBottom: 16,
  },
  signOutText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    gap: 16,
  },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  modalTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  input: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular" },
  saveBtn: { paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  saveBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
