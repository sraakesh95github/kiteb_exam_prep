import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import {
  useListFlashcardDecks,
  useCreateFlashcardDeck,
  useDeleteFlashcardDeck,
  getListFlashcardDecksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

type DeckItem = {
  id: number;
  name: string;
  certificationId?: number | null;
  certificationName?: string | null;
  isPreset: boolean;
  cardCount: number;
  createdAt: string;
};

function DeckCard({ deck, onDelete }: { deck: DeckItem; onDelete: (id: number) => void }) {
  const colors = useColors();
  const router = useRouter();

  return (
    <TouchableOpacity
      style={[styles.deckCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => router.push(`/flashcards/${deck.id}`)}
      activeOpacity={0.75}
    >
      <View style={styles.deckCardInner}>
        <View style={styles.deckIconWrap}>
          <View style={[styles.deckIcon, { backgroundColor: deck.isPreset ? colors.primary : colors.secondary }]}>
            <Feather
              name="layers"
              size={18}
              color={deck.isPreset ? colors.primaryForeground : colors.secondaryForeground}
            />
          </View>
        </View>
        <View style={styles.deckInfo}>
          <Text style={[styles.deckName, { color: colors.foreground }]} numberOfLines={2}>
            {deck.name}
          </Text>
          <View style={styles.deckMeta}>
            {deck.certificationName ? (
              <View style={[styles.certBadge, { backgroundColor: colors.muted }]}>
                <Text style={[styles.certBadgeText, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {deck.certificationName}
                </Text>
              </View>
            ) : null}
            {deck.isPreset ? (
              <View style={[styles.presetBadge, { backgroundColor: colors.primary + "20" }]}>
                <Text style={[styles.presetBadgeText, { color: colors.primary }]}>Preset</Text>
              </View>
            ) : null}
          </View>
        </View>
        <View style={styles.deckRight}>
          <Text style={[styles.cardCountNum, { color: colors.primary }]}>{deck.cardCount}</Text>
          <Text style={[styles.cardCountLabel, { color: colors.mutedForeground }]}>
            {deck.cardCount === 1 ? "card" : "cards"}
          </Text>
          {!deck.isPreset && (
            <TouchableOpacity
              onPress={() => onDelete(deck.id)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.deleteBtn}
            >
              <Feather name="trash-2" size={14} color={colors.destructive} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

function CreateDeckModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const colors = useColors();
  const [name, setName] = useState("");
  const createDeck = useCreateFlashcardDeck();

  const handleCreate = () => {
    if (!name.trim()) return;
    createDeck.mutate(
      { data: { name: name.trim() } },
      {
        onSuccess: () => {
          setName("");
          onCreated();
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
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>New Deck</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>DECK NAME</Text>
          <View style={[styles.inputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. My AWS Review Cards"
              placeholderTextColor={colors.mutedForeground}
              style={[styles.input, { color: colors.foreground }]}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleCreate}
            />
          </View>
          <TouchableOpacity
            style={[styles.createBtn, { backgroundColor: colors.primary, opacity: name.trim() ? 1 : 0.5 }]}
            onPress={handleCreate}
            disabled={!name.trim() || createDeck.isPending}
            activeOpacity={0.8}
          >
            {createDeck.isPending ? (
              <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
              <Text style={[styles.createBtnText, { color: colors.primaryForeground }]}>Create Deck</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function FlashcardsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);

  const { data: decks, isLoading, refetch } = useListFlashcardDecks({
    query: { queryKey: getListFlashcardDecksQueryKey() },
  });

  const deleteDeck = useDeleteFlashcardDeck();

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const presetDecks = (decks ?? []).filter((d) => d.isPreset);
  const customDecks = (decks ?? []).filter((d) => !d.isPreset);

  const handleDelete = (id: number) => {
    Alert.alert("Delete Deck", "Are you sure you want to delete this deck and all its cards?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteDeck.mutate(
            { id },
            {
              onSuccess: () => {
                queryClient.invalidateQueries({ queryKey: getListFlashcardDecksQueryKey() });
              },
            }
          );
        },
      },
    ]);
  };

  const handleCreated = () => {
    queryClient.invalidateQueries({ queryKey: getListFlashcardDecksQueryKey() });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Flashcards</Text>
            <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
              Tap a deck to start studying
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.newBtn, { backgroundColor: colors.primary }]}
            onPress={() => setShowCreate(true)}
            activeOpacity={0.8}
          >
            <Feather name="plus" size={18} color={colors.primaryForeground} />
            <Text style={[styles.newBtnText, { color: colors.primaryForeground }]}>New Deck</Text>
          </TouchableOpacity>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={[]}
          renderItem={null}
          ListHeaderComponent={
            <>
              {presetDecks.length > 0 && (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <View style={[styles.groupDot, { backgroundColor: colors.primary }]} />
                    <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>PRESET DECKS</Text>
                  </View>
                  {presetDecks.map((deck) => (
                    <DeckCard key={deck.id} deck={deck as DeckItem} onDelete={handleDelete} />
                  ))}
                </View>
              )}
              {customDecks.length > 0 && (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <View style={[styles.groupDot, { backgroundColor: colors.secondary }]} />
                    <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>MY DECKS</Text>
                  </View>
                  {customDecks.map((deck) => (
                    <DeckCard key={deck.id} deck={deck as DeckItem} onDelete={handleDelete} />
                  ))}
                </View>
              )}
              {!isLoading && (decks ?? []).length === 0 && (
                <View style={styles.centered}>
                  <Feather name="layers" size={48} color={colors.mutedForeground} />
                  <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No decks yet</Text>
                  <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                    Create your first deck or wait for preset decks to load
                  </Text>
                </View>
              )}
            </>
          }
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: bottomPad + 100 }}
          showsVerticalScrollIndicator={false}
          onRefresh={refetch}
          refreshing={isLoading}
          keyExtractor={() => "header"}
        />
      )}

      <CreateDeckModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={handleCreated}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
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
  newBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 4,
  },
  newBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
    paddingVertical: 48,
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
  section: { marginBottom: 24 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  groupDot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1.2,
  },
  deckCard: {
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
    overflow: "hidden",
  },
  deckCardInner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  deckIconWrap: { flexShrink: 0 },
  deckIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  deckInfo: { flex: 1, gap: 6 },
  deckName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 20,
  },
  deckMeta: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  certBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    maxWidth: 180,
  },
  certBadgeText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  presetBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  presetBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  deckRight: { alignItems: "center", gap: 2, minWidth: 44 },
  cardCountNum: { fontSize: 22, fontFamily: "Inter_700Bold", lineHeight: 26 },
  cardCountLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
  deleteBtn: { marginTop: 4 },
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
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  fieldLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8 },
  inputRow: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  input: { fontSize: 15, fontFamily: "Inter_400Regular" },
  createBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  createBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
