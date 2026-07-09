import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { type Href, Link, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import { useSSO, useSignIn, useAuth } from "@clerk/expo";
import { useColors } from "@/hooks/useColors";

WebBrowser.maybeCompleteAuthSession();

function useWarmUpBrowser() {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);
}

export default function SignInScreen() {
  useWarmUpBrowser();

  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const isWeb = Platform.OS === "web";

  const { isSignedIn } = useAuth();
  const { startSSOFlow } = useSSO();
  const { signIn, errors: signInErrors, fetchStatus } = useSignIn();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [error, setError] = useState("");
  const [ssoLoading, setSsoLoading] = useState(false);

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  if (isSignedIn) return null;

  const handleGoogleSignIn = useCallback(async () => {
    setSsoLoading(true);
    setError("");
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl: AuthSession.makeRedirectUri(),
      });
      if (createdSessionId && setActive) {
        await setActive({
          session: createdSessionId,
          navigate: async ({ decorateUrl }) => {
            router.replace("/(tabs)");
          },
        });
      }
    } catch (err: any) {
      setError("Google sign-in failed. Please try again.");
    } finally {
      setSsoLoading(false);
    }
  }, [startSSOFlow, router]);

  const handleEmailSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      setError("Please enter your email and password.");
      return;
    }
    setError("");
    const { error: signInError } = await signIn.password({ emailAddress: email.trim(), password });
    if (signInError) {
      setError(signInError.message ?? "Sign in failed.");
      return;
    }
    if (signIn.status === "complete") {
      await signIn.finalize({
        navigate: ({ decorateUrl }) => {
          router.replace("/(tabs)");
        },
      });
    }
  };

  const handleVerify = async () => {
    await signIn.mfa.verifyEmailCode({ code: verifyCode });
    if (signIn.status === "complete") {
      await signIn.finalize({
        navigate: ({ decorateUrl }) => {
          router.replace("/(tabs)");
        },
      });
    }
  };

  const showVerify = signIn.status === "needs_client_trust";

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          styles.inner,
          { paddingTop: topPad + 32, paddingBottom: bottomPad + 32 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Brand */}
        <View style={styles.brand}>
          <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
            <Feather name="book-open" size={28} color="#ffffff" />
          </View>
          <Text style={[styles.appName, { color: colors.foreground }]}>Shaghaf ExamPrep</Text>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            Sharpen your certification skills
          </Text>
        </View>

        {/* Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {showVerify ? (
            <>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Verify your identity</Text>
              <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
                Enter the code sent to your email
              </Text>
              <View style={styles.fieldWrap}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>VERIFICATION CODE</Text>
                <View style={[styles.inputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Feather name="shield" size={16} color={colors.mutedForeground} />
                  <TextInput
                    value={verifyCode}
                    onChangeText={setVerifyCode}
                    placeholder="000000"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="number-pad"
                    style={[styles.input, { color: colors.foreground }]}
                    autoFocus
                  />
                </View>
              </View>
              {!!error && (
                <View style={styles.errorRow}>
                  <Feather name="alert-circle" size={14} color={colors.destructive} />
                  <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                </View>
              )}
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                onPress={handleVerify}
                disabled={fetchStatus === "fetching"}
                activeOpacity={0.8}
              >
                {fetchStatus === "fetching" ? (
                  <ActivityIndicator size="small" color={colors.primaryForeground} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Verify</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => signIn.mfa.sendEmailCode()} style={styles.linkRow}>
                <Text style={[styles.linkText, { color: colors.primary }]}>Resend code</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => signIn.reset()} style={styles.linkRow}>
                <Text style={[styles.linkText, { color: colors.mutedForeground }]}>Start over</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Welcome back</Text>
              <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
                Sign in to your account
              </Text>

              {/* Google SSO */}
              <TouchableOpacity
                style={[styles.ssoBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
                onPress={handleGoogleSignIn}
                disabled={ssoLoading || fetchStatus === "fetching"}
                activeOpacity={0.8}
              >
                {ssoLoading ? (
                  <ActivityIndicator size="small" color={colors.foreground} />
                ) : (
                  <>
                    <Text style={styles.googleG}>G</Text>
                    <Text style={[styles.ssoBtnText, { color: colors.foreground }]}>Continue with Google</Text>
                  </>
                )}
              </TouchableOpacity>

              {/* Divider */}
              <View style={styles.divider}>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                <Text style={[styles.dividerText, { color: colors.mutedForeground }]}>or</Text>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              </View>

              {/* Email */}
              <View style={styles.fieldWrap}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>EMAIL</Text>
                <View style={[styles.inputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Feather name="mail" size={16} color={colors.mutedForeground} />
                  <TextInput
                    value={email}
                    onChangeText={(v) => { setEmail(v); setError(""); }}
                    placeholder="you@example.com"
                    placeholderTextColor={colors.mutedForeground}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoCorrect={false}
                    returnKeyType="next"
                    style={[styles.input, { color: colors.foreground }]}
                  />
                </View>
                {signInErrors?.fields?.identifier && (
                  <Text style={[styles.fieldError, { color: colors.destructive }]}>
                    {signInErrors.fields.identifier.message}
                  </Text>
                )}
              </View>

              {/* Password */}
              <View style={styles.fieldWrap}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>PASSWORD</Text>
                <View style={[styles.inputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Feather name="lock" size={16} color={colors.mutedForeground} />
                  <TextInput
                    value={password}
                    onChangeText={(v) => { setPassword(v); setError(""); }}
                    placeholder="Your password"
                    placeholderTextColor={colors.mutedForeground}
                    secureTextEntry={!showPassword}
                    returnKeyType="done"
                    onSubmitEditing={handleEmailSignIn}
                    style={[styles.input, { color: colors.foreground }]}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((v) => !v)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Feather name={showPassword ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>
                {signInErrors?.fields?.password && (
                  <Text style={[styles.fieldError, { color: colors.destructive }]}>
                    {signInErrors.fields.password.message}
                  </Text>
                )}
              </View>

              {/* Global error */}
              {!!error && (
                <View style={styles.errorRow}>
                  <Feather name="alert-circle" size={14} color={colors.destructive} />
                  <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                </View>
              )}

              {/* Sign in button */}
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.primary, opacity: (!email || !password || fetchStatus === "fetching") ? 0.6 : 1 }]}
                onPress={handleEmailSignIn}
                disabled={!email || !password || fetchStatus === "fetching"}
                activeOpacity={0.8}
              >
                {fetchStatus === "fetching" ? (
                  <ActivityIndicator size="small" color={colors.primaryForeground} />
                ) : (
                  <>
                    <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Sign In</Text>
                    <Feather name="arrow-right" size={18} color={colors.primaryForeground} />
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Sign up link */}
        <View style={styles.bottomRow}>
          <Text style={[styles.bottomText, { color: colors.mutedForeground }]}>
            Don't have an account?{" "}
          </Text>
          <Link href={"/(auth)/sign-up" as Href}>
            <Text style={[styles.bottomLink, { color: colors.primary }]}>Create one</Text>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: {
    paddingHorizontal: 24,
    gap: 24,
  },
  brand: { alignItems: "center", gap: 10 },
  logoBox: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  appName: { fontSize: 26, fontFamily: "Inter_700Bold" },
  tagline: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    gap: 16,
  },
  cardTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  cardSubtitle: { fontSize: 14, fontFamily: "Inter_400Regular", marginTop: -8 },
  ssoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  googleG: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#4285F4",
  },
  ssoBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: -4,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  fieldWrap: { gap: 8 },
  fieldLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8 },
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
  fieldError: { fontSize: 12, fontFamily: "Inter_400Regular" },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  errorText: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 4,
  },
  primaryBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  linkRow: { alignItems: "center", paddingVertical: 4 },
  linkText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
  },
  bottomText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  bottomLink: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
