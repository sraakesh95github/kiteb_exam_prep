import React, { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import {
  useGetFlashcardDeck,
  useCreateFlashcard,
  useDeleteFlashcard,
  getGetFlashcardDeckQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

type Card = { id: number; deckId: number; front: string; back: string; createdAt: string };

function FlipCard({
  card,
  index,
  total,
}: {
  card: Card;
  index: number;
  total: number;
}) {
  const colors = useColors();
  const [flipped, setFlipped] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  const flip = () => {
    const toValue = flipped ? 0 : 1;
    Animated.spring(anim, { toValue, useNativeDriver: true, friction: 8, tension: 60 }).start();
    setFlipped(!flipped);
  };

  const frontRotate = anim.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });
  const backRotate = anim.interpolate({ inputRange: [0, 1], outputRange: ["180deg", "360deg"] });

  return (
    <TouchableOpacity onPress={flip} activeOpacity={0.95} style={styles.flipCardContainer}>
      {/* Front */}
      <Animated.View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
          { transform: [{ perspective: 1200 }, { rotateY: frontRotate }] },
          flipped && styles.cardHidden,
        ]}
      >
        <View style={styles.cardSideBadge}>
          <Text style={[styles.cardSideBadgeText, { color: colors.mutedForeground }]}>
            {index + 1} / {total} · TERM
          </Text>
        </View>
        <Text style={[styles.cardMainText, { color: colors.foreground }]}>{card.front}</Text>
        <View style={styles.cardTapHint}>
          <Feather name="refresh-cw" size={14} color={colors.mutedForeground} />
          <Text style={[styles.cardTapHintText, { color: colors.mutedForeground }]}>Tap to reveal</Text>
        </View>
      </Animated.View>

      {/* Back */}
      <Animated.View
        style={[
          styles.card,
          styles.cardBack,
          { backgroundColor: colors.primary + "12", borderColor: colors.primary + "40" },
          { transform: [{ perspective: 1200 }, { rotateY: backRotate }] },
          !flipped && styles.cardHidden,
        ]}
      >
        <View style={styles.cardSideBadge}>
          <Text style={[styles.cardSideBadgeText, { color: colors.primary }]}>
            {index + 1} / {total} · DEFINITION
          </Text>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.cardScrollContent}>
          <Text style={[styles.cardBackText, { color: colors.foreground }]}>{card.back}</Text>
        </ScrollView>
        <View style={styles.cardTapHint}>
          <Feather name="refresh-cw" size={14} color={colors.primary} />
          <Text style={[styles.cardTapHintText, { color: colors.primary }]}>Tap to flip back</Text>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
}

function AddCardModal({
  visible,
  deckId,
  onClose,
  onAdded,
}: {
  visible: boolean;
  deckId: number;
  onClose: () => void;
  onAdded: () => void;
}) {
  const colors = useColors();
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const createCard = useCreateFlashcard();

  const handleAdd = () => {
    if (!front.trim() || !back.trim()) return;
    createCard.mutate(
      { id: deckId, data: { front: front.trim(), back: back.trim() } },
      {
        onSuccess: () => {
          setFront("");
          setBack("");
          onAdded();
          onClose();
        },
      }
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Add Card</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>TERM (FRONT)</Text>
            <View style={[styles.inputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <TextInput
                value={front}
                onChangeText={setFront}
                placeholder="e.g. Amazon S3 Standard-IA"
                placeholderTextColor={colors.mutedForeground}
                style={[styles.input, { color: colors.foreground }]}
                autoFocus
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>DEFINITION (BACK)</Text>
            <View style={[styles.inputRow, styles.textareaRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <TextInput
                value={back}
                onChangeText={setBack}
                placeholder="e.g. Infrequent access storage with lower cost and per-GB retrieval fee..."
                placeholderTextColor={colors.mutedForeground}
                style={[styles.input, styles.textarea, { color: colors.foreground }]}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>
          </View>

          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: colors.primary, opacity: front.trim() && back.trim() ? 1 : 0.5 }]}
            onPress={handleAdd}
            disabled={!front.trim() || !back.trim() || createCard.isPending}
            activeOpacity={0.8}
          >
            {createCard.isPending ? (
              <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
              <>
                <Feather name="plus" size={18} color={colors.primaryForeground} />
                <Text style={[styles.addBtnText, { color: colors.primaryForeground }]}>Add Card</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function DeckViewerScreen() {
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const id = Number(deckId);
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isWeb = Platform.OS === "web";

  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAddCard, setShowAddCard] = useState(false);

  const { data: deck, isLoading } = useGetFlashcardDeck(id, {
    query: { queryKey: getGetFlashcardDeckQueryKey(id), enabled: !!id },
  });

  const deleteCard = useDeleteFlashcard();

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const cards: Card[] = (deck?.cards ?? []) as Card[];
  const currentCard = cards[currentIndex];
  const total = cards.length;

  const goNext = () => {
    if (currentIndex < total - 1) setCurrentIndex(currentIndex + 1);
  };

  const goPrev = () => {
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  };

  const handleDeleteCard = (cardId: number) => {
    deleteCard.mutate(
      { id: cardId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetFlashcardDeckQueryKey(id) });
          if (currentIndex >= total - 1 && currentIndex > 0) {
            setCurrentIndex(currentIndex - 1);
          }
        },
      }
    );
  };

  const handleAdded = () => {
    queryClient.invalidateQueries({ queryKey: getGetFlashcardDeckQueryKey(id) });
    queryClient.invalidateQueries({ queryKey: ["listFlashcardDecks"] });
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!deck) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Deck not found</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.deckTitle, { color: colors.foreground }]} numberOfLines={1}>
            {deck.name}
          </Text>
          {deck.certificationName && (
            <Text style={[styles.deckSubtitle, { color: colors.mutedForeground }]} numberOfLines={1}>
              {deck.certificationName}
            </Text>
          )}
        </View>
        {!deck.isPreset && (
          <TouchableOpacity
            onPress={() => setShowAddCard(true)}
            style={[styles.addCardBtn, { backgroundColor: colors.primary }]}
            activeOpacity={0.8}
          >
            <Feather name="plus" size={18} color={colors.primaryForeground} />
          </TouchableOpacity>
        )}
      </View>

      {total === 0 ? (
        <View style={styles.centered}>
          <Feather name="layers" size={48} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No cards yet</Text>
          {!deck.isPreset && (
            <TouchableOpacity
              style={[styles.emptyAddBtn, { backgroundColor: colors.primary }]}
              onPress={() => setShowAddCard(true)}
              activeOpacity={0.8}
            >
              <Text style={[styles.emptyAddBtnText, { color: colors.primaryForeground }]}>Add First Card</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <View style={[styles.content, { paddingBottom: bottomPad + 24 }]}>
          {/* Progress bar */}
          <View style={styles.progressWrap}>
            <View style={[styles.progressTrack, { backgroundColor: colors.muted }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: colors.primary, width: `${((currentIndex + 1) / total) * 100}%` },
                ]}
              />
            </View>
            <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>
              {currentIndex + 1} of {total}
            </Text>
          </View>

          {/* Card */}
          {currentCard && (
            <FlipCard key={currentCard.id} card={currentCard} index={currentIndex} total={total} />
          )}

          {/* Navigation */}
          <View style={styles.navRow}>
            <TouchableOpacity
              style={[styles.navBtn, { backgroundColor: colors.card, borderColor: colors.border, opacity: currentIndex === 0 ? 0.4 : 1 }]}
              onPress={goPrev}
              disabled={currentIndex === 0}
              activeOpacity={0.7}
            >
              <Feather name="arrow-left" size={20} color={colors.foreground} />
              <Text style={[styles.navBtnText, { color: colors.foreground }]}>Prev</Text>
            </TouchableOpacity>

            {!deck.isPreset && currentCard && (
              <TouchableOpacity
                onPress={() => handleDeleteCard(currentCard.id)}
                style={[styles.deleteCardBtn, { borderColor: colors.destructive + "40" }]}
                activeOpacity={0.7}
              >
                <Feather name="trash-2" size={16} color={colors.destructive} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.navBtn, { backgroundColor: colors.card, borderColor: colors.border, opacity: currentIndex === total - 1 ? 0.4 : 1 }]}
              onPress={goNext}
              disabled={currentIndex === total - 1}
              activeOpacity={0.7}
            >
              <Text style={[styles.navBtnText, { color: colors.foreground }]}>Next</Text>
              <Feather name="arrow-right" size={20} color={colors.foreground} />
            </TouchableOpacity>
          </View>

          {/* Shuffle hint */}
          <TouchableOpacity
            onPress={() => setCurrentIndex(Math.floor(Math.random() * total))}
            style={styles.shuffleBtn}
            activeOpacity={0.7}
          >
            <Feather name="shuffle" size={14} color={colors.mutedForeground} />
            <Text style={[styles.shuffleText, { color: colors.mutedForeground }]}>Shuffle to random card</Text>
          </TouchableOpacity>
        </View>
      )}

      <AddCardModal
        visible={showAddCard}
        deckId={id}
        onClose={() => setShowAddCard(false)}
        onAdded={handleAdded}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: { padding: 4 },
  headerCenter: { flex: 1 },
  deckTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  deckSubtitle: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  addCardBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  emptyAddBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  emptyAddBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  content: { flex: 1, paddingHorizontal: 16, gap: 16 },
  progressWrap: { flexDirection: "row", alignItems: "center", gap: 10 },
  progressTrack: { flex: 1, height: 4, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 2 },
  progressLabel: { fontSize: 12, fontFamily: "Inter_500Medium", minWidth: 52, textAlign: "right" },
  flipCardContainer: { flex: 1, minHeight: 260 },
  card: {
    position: "absolute",
    width: "100%",
    height: "100%",
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    backfaceVisibility: "hidden",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  cardBack: {
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  cardHidden: { pointerEvents: "none" },
  cardSideBadge: { position: "absolute", top: 16, left: 16 },
  cardSideBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8 },
  cardMainText: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
    lineHeight: 30,
  },
  cardScrollContent: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  cardBackText: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 24,
    paddingTop: 28,
  },
  cardTapHint: {
    position: "absolute",
    bottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardTapHintText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  navBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  navBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  deleteCardBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  shuffleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
  },
  shuffleText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 440,
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    gap: 16,
  },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  modalTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8 },
  inputRow: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  textareaRow: { paddingVertical: 10 },
  input: { fontSize: 15, fontFamily: "Inter_400Regular" },
  textarea: { minHeight: 80 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  addBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
