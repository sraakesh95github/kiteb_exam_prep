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
import { useSSO, useSignUp, useAuth } from "@clerk/expo";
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

export default function SignUpScreen() {
  useWarmUpBrowser();

  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const isWeb = Platform.OS === "web";

  const { isSignedIn } = useAuth();
  const { startSSOFlow } = useSSO();
  const { signUp, errors, fetchStatus } = useSignUp();

  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [error, setError] = useState("");
  const [ssoLoading, setSsoLoading] = useState(false);

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  if (isSignedIn) return null;

  const showVerify =
    signUp.status === "missing_requirements" &&
    signUp.unverifiedFields.includes("email_address") &&
    signUp.missingFields.length === 0;

  const handleGoogleSignUp = useCallback(async () => {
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
      setError("Google sign-up failed. Please try again.");
    } finally {
      setSsoLoading(false);
    }
  }, [startSSOFlow, router]);

  const handleSignUp = async () => {
    if (!email.trim() || !password.trim()) {
      setError("Please fill in all required fields.");
      return;
    }
    setError("");
    const { error: signUpError } = await signUp.password({
      emailAddress: email.trim(),
      password,
      ...(firstName.trim() ? { firstName: firstName.trim() } : {}),
    });
    if (signUpError) {
      setError(signUpError.message ?? "Sign up failed.");
      return;
    }
    await signUp.verifications.sendEmailCode();
  };

  const handleVerify = async () => {
    await signUp.verifications.verifyEmailCode({ code: verifyCode });
    if (signUp.status === "complete") {
      await signUp.finalize({
        navigate: ({ decorateUrl }) => {
          router.replace("/(tabs)");
        },
      });
    } else {
      setError("Verification failed. Please check the code.");
    }
  };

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
        </View>

        {/* Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {showVerify ? (
            <>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Check your email</Text>
              <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
                We sent a code to {email}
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
                  <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Verify Email</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => signUp.verifications.sendEmailCode()}
                style={styles.linkRow}
              >
                <Text style={[styles.linkText, { color: colors.primary }]}>Resend code</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Create account</Text>
              <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
                Start studying for your certifications
              </Text>

              {/* Google SSO */}
              <TouchableOpacity
                style={[styles.ssoBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
                onPress={handleGoogleSignUp}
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

              {/* First name (optional) */}
              <View style={styles.fieldWrap}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>FIRST NAME (OPTIONAL)</Text>
                <View style={[styles.inputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Feather name="user" size={16} color={colors.mutedForeground} />
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="Your first name"
                    placeholderTextColor={colors.mutedForeground}
                    autoCapitalize="words"
                    returnKeyType="next"
                    style={[styles.input, { color: colors.foreground }]}
                  />
                </View>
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
                {errors?.fields?.emailAddress && (
                  <Text style={[styles.fieldError, { color: colors.destructive }]}>
                    {errors.fields.emailAddress.message}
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
                    placeholder="At least 8 characters"
                    placeholderTextColor={colors.mutedForeground}
                    secureTextEntry={!showPassword}
                    returnKeyType="done"
                    onSubmitEditing={handleSignUp}
                    style={[styles.input, { color: colors.foreground }]}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((v) => !v)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Feather name={showPassword ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>
                {errors?.fields?.password && (
                  <Text style={[styles.fieldError, { color: colors.destructive }]}>
                    {errors.fields.password.message}
                  </Text>
                )}
              </View>

              {/* Captcha for bot protection */}
              <View nativeID="clerk-captcha" />

              {/* Global error */}
              {!!error && (
                <View style={styles.errorRow}>
                  <Feather name="alert-circle" size={14} color={colors.destructive} />
                  <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                </View>
              )}

              {/* Create account button */}
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.primary, opacity: (!email || !password || fetchStatus === "fetching") ? 0.6 : 1 }]}
                onPress={handleSignUp}
                disabled={!email || !password || fetchStatus === "fetching"}
                activeOpacity={0.8}
              >
                {fetchStatus === "fetching" ? (
                  <ActivityIndicator size="small" color={colors.primaryForeground} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Create Account</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Sign in link */}
        <View style={styles.bottomRow}>
          <Text style={[styles.bottomText, { color: colors.mutedForeground }]}>
            Already have an account?{" "}
          </Text>
          <Link href={"/(auth)/sign-in" as Href}>
            <Text style={[styles.bottomLink, { color: colors.primary }]}>Sign in</Text>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: { paddingHorizontal: 24, gap: 24 },
  brand: { alignItems: "center", gap: 10 },
  logoBox: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  appName: { fontSize: 26, fontFamily: "Inter_700Bold" },
  card: { borderRadius: 16, borderWidth: 1, padding: 24, gap: 16 },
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
  googleG: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#4285F4" },
  ssoBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  divider: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: -4 },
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
