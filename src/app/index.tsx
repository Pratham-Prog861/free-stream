import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import VideoCard from "../components/VideoCard";
import {
  getPopularVideos,
  getTrendingVideos,
  searchVideos,
  VideoSummary,
} from "../services/invidiousApi";

type FeedMode = "trending" | "popular";

export default function HomeScreen() {
  const [videos, setVideos] = useState<VideoSummary[]>([]);
  const [mode, setMode] = useState<FeedMode>("trending");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const title = useMemo(() => {
    if (isSearching) return `Search results for "${query.trim()}"`;
    return mode === "trending" ? "Trending" : "Popular";
  }, [isSearching, mode, query]);

  const loadFeed = useCallback(
    async (nextMode: FeedMode, silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      setIsSearching(false);

      try {
        const data =
          nextMode === "trending"
            ? await getTrendingVideos()
            : await getPopularVideos();
        setVideos(data);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to load feed from Invidious.";
        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadFeed(mode);
  }, [loadFeed, mode]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    if (isSearching && query.trim()) {
      void handleSearch(true);
      return;
    }
    void loadFeed(mode, true);
  }, [isSearching, loadFeed, mode, query]);

  const handleSearch = useCallback(
    async (silent = false) => {
      const trimmed = query.trim();
      if (!trimmed) {
        setIsSearching(false);
        void loadFeed(mode, silent);
        return;
      }

      if (!silent) setLoading(true);
      setError(null);

      try {
        const results = await searchVideos(trimmed);
        setVideos(results);
        setIsSearching(true);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Search failed on Invidious API.";
        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [loadFeed, mode, query],
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerWrap}>
        <Text style={styles.brand}>FreeStream</Text>
        <Text style={styles.subtitle}>{title}</Text>

        <View style={styles.searchRow}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search videos"
            placeholderTextColor="#7B8794"
            style={styles.searchInput}
            returnKeyType="search"
            onSubmitEditing={() => {
              void handleSearch();
            }}
          />
          <Pressable
            onPress={() => {
              void handleSearch();
            }}
            style={styles.searchButton}
          >
            <Text style={styles.searchButtonText}>Search</Text>
          </Pressable>
        </View>

        <View style={styles.tabRow}>
          <Pressable
            onPress={() => {
              setMode("trending");
              setQuery("");
            }}
            style={[styles.tabButton, mode === "trending" && styles.tabButtonActive]}
          >
            <Text
              style={[styles.tabText, mode === "trending" && styles.tabTextActive]}
            >
              Trending
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setMode("popular");
              setQuery("");
            }}
            style={[styles.tabButton, mode === "popular" && styles.tabButtonActive]}
          >
            <Text style={[styles.tabText, mode === "popular" && styles.tabTextActive]}>
              Popular
            </Text>
          </Pressable>
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#0EA5E9" />
          <Text style={styles.stateText}>Loading videos...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Text style={styles.errorTitle}>Feed error</Text>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            onPress={() => {
              if (isSearching) {
                void handleSearch();
              } else {
                void loadFeed(mode);
              }
            }}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.listContent}
          data={videos}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Text style={styles.stateText}>No videos found.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <VideoCard
              video={item}
              onPress={() =>
                router.push({ pathname: "/video", params: { id: item.id } })
              }
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#050816",
  },
  headerWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: "#091022",
    borderBottomWidth: 1,
    borderBottomColor: "#14213D",
  },
  brand: {
    fontSize: 24,
    fontWeight: "800",
    color: "#F8FAFC",
    letterSpacing: 0.2,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "#93C5FD",
  },
  searchRow: {
    marginTop: 12,
    flexDirection: "row",
    gap: 10,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#1E293B",
    borderRadius: 14,
    backgroundColor: "#0F172A",
    color: "#E2E8F0",
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  searchButton: {
    borderRadius: 14,
    paddingHorizontal: 16,
    justifyContent: "center",
    backgroundColor: "#0EA5E9",
  },
  searchButtonText: {
    color: "#02142D",
    fontWeight: "700",
  },
  tabRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  tabButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  tabButtonActive: {
    borderColor: "#38BDF8",
    backgroundColor: "#082F49",
  },
  tabText: {
    color: "#A5B4FC",
    fontWeight: "600",
  },
  tabTextActive: {
    color: "#E0F2FE",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 22,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  stateText: {
    marginTop: 12,
    color: "#CBD5E1",
    fontSize: 15,
    textAlign: "center",
  },
  errorTitle: {
    color: "#FCA5A5",
    fontSize: 20,
    fontWeight: "700",
  },
  errorText: {
    marginTop: 8,
    color: "#FECACA",
    textAlign: "center",
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: "#1D4ED8",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: "#EFF6FF",
    fontWeight: "700",
  },
});
