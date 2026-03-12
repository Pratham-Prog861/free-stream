import { useLocalSearchParams, useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  getVideoComments,
  getVideoDetails,
  VideoComment,
  VideoSummary,
} from "../services/invidiousApi";

type QualityOption = {
  key: string;
  label: string;
  quality: number | null;
  url: string;
};

export default function VideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [videoUrl, setVideoUrl] = useState("");
  const [title, setTitle] = useState("");
  const [uploaderName, setUploaderName] = useState("");
  const [description, setDescription] = useState("");
  const [relatedVideos, setRelatedVideos] = useState<VideoSummary[]>([]);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [qualityOptions, setQualityOptions] = useState<QualityOption[]>([]);
  const [selectedQualityKey, setSelectedQualityKey] = useState("auto");
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const safeId = useMemo(() => (typeof id === "string" ? id : ""), [id]);

  const loadVideo = useCallback(async () => {
    if (!safeId) {
      setError("Missing video id.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const videoData = await getVideoDetails(safeId);

      if (!videoData.playbackUrl) {
        throw new Error("No playable stream returned by this instance.");
      }

      const options = videoData.qualityStreams;
      const preferred =
        options.find((option) => option.quality !== null) ??
        options[0] ?? {
          key: "auto",
          label: "Auto",
          quality: null,
          url: videoData.playbackUrl,
        };

      setQualityOptions(options);
      setSelectedQualityKey(preferred.key);
      setVideoUrl(preferred.url);
      setTitle(videoData.title);
      setUploaderName(videoData.uploaderName);
      setDescription(videoData.description);
      setIsDescriptionExpanded(false);
      setRelatedVideos(videoData.relatedVideos.slice(0, 8));

      try {
        const commentData = await getVideoComments(safeId);
        setComments(commentData.slice(0, 20));
      } catch {
        setComments([]);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to open video data.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [safeId]);

  useEffect(() => {
    void loadVideo();
  }, [loadVideo]);

  const player = useVideoPlayer(videoUrl, (instance) => {
    instance.play();
  });

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#FF0033" />
        <Text style={styles.stateText}>Loading video...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.errorTitle}>Player error</Text>
        <Text style={styles.errorBody}>{error}</Text>
        <Pressable
          onPress={() => {
            void loadVideo();
          }}
          style={styles.retryButton}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {videoUrl ? (
        <VideoView player={player} style={styles.video} nativeControls contentFit="contain" />
      ) : (
        <View style={styles.video} />
      )}

      <View style={styles.metaWrap}>
        <Text style={styles.title}>{title || "Untitled video"}</Text>
        <Text style={styles.channel}>{uploaderName || "Unknown channel"}</Text>

        {qualityOptions.length > 0 && (
          <View style={styles.qualityRow}>
            <Text style={styles.qualityLabel}>Quality</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {qualityOptions.map((option) => {
                const active = selectedQualityKey === option.key;
                return (
                  <Pressable
                    key={option.key}
                    style={[styles.qualityChip, active && styles.qualityChipActive]}
                    onPress={() => {
                      setSelectedQualityKey(option.key);
                      setVideoUrl(option.url);
                    }}
                  >
                    <Text style={[styles.qualityChipText, active && styles.qualityChipTextActive]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        <View style={styles.descriptionCard}>
          {description ? (
            <Text
              style={styles.description}
              numberOfLines={isDescriptionExpanded ? undefined : 3}
            >
              {description}
            </Text>
          ) : (
            <Text style={styles.descriptionMuted}>No description available.</Text>
          )}

          {!!description && description.length > 120 && (
            <Pressable
              onPress={() => setIsDescriptionExpanded((value) => !value)}
              style={styles.descriptionToggle}
            >
              <Text style={styles.descriptionToggleText}>
                {isDescriptionExpanded ? "Show less" : "Show more"}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Comments ({comments.length})</Text>
        {comments.length === 0 ? (
          <Text style={styles.emptyText}>No comments available.</Text>
        ) : (
          comments.map((comment, index) => (
            <View key={`${comment.author}-${index}`} style={styles.commentCard}>
              <View style={styles.commentHeader}>
                {comment.authorThumbnail ? (
                  <Image source={{ uri: comment.authorThumbnail }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarFallback} />
                )}
                <View style={styles.commentMetaWrap}>
                  <Text style={styles.commentAuthor}>{comment.author}</Text>
                  <Text style={styles.commentMeta}>
                    {comment.publishedText || "recent"} - {comment.likeCount} likes
                  </Text>
                </View>
              </View>
              <Text style={styles.commentBody}>{comment.content || "(empty)"}</Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Related videos</Text>
        {relatedVideos.length === 0 ? (
          <Text style={styles.emptyText}>No related videos.</Text>
        ) : (
          relatedVideos.map((related) => (
            <Pressable
              key={related.id}
              style={styles.relatedCard}
              onPress={() =>
                router.push({ pathname: "/video", params: { id: related.id } })
              }
            >
              <Image source={{ uri: related.thumbnail }} style={styles.relatedThumb} />
              <View style={styles.relatedMeta}>
                <Text style={styles.relatedTitle} numberOfLines={2}>
                  {related.title}
                </Text>
                <Text style={styles.relatedChannel} numberOfLines={1}>
                  {related.uploaderName}
                </Text>
              </View>
            </Pressable>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F0F0F",
  },
  content: {
    paddingBottom: 24,
  },
  video: {
    width: "100%",
    height: 240,
    backgroundColor: "#000",
  },
  metaWrap: {
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  title: {
    color: "#F1F1F1",
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 24,
  },
  channel: {
    color: "#AAAAAA",
    fontSize: 13,
    marginTop: 6,
    fontWeight: "500",
  },
  qualityRow: {
    marginTop: 12,
  },
  qualityLabel: {
    color: "#CFCFCF",
    fontSize: 12,
    marginBottom: 8,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  qualityChip: {
    borderWidth: 1,
    borderColor: "#3A3A3A",
    backgroundColor: "#252525",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginRight: 8,
    minWidth: 110,
  },
  qualityChipActive: {
    borderColor: "#FF0033",
    backgroundColor: "#43000D",
  },
  qualityChipText: {
    color: "#EAEAEA",
    fontSize: 12,
    fontWeight: "700",
  },
  qualityChipTextActive: {
    color: "#FFFFFF",
  },
  descriptionCard: {
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: "#1D1D1D",
    padding: 12,
  },
  description: {
    color: "#E5E5E5",
    fontSize: 14,
    lineHeight: 20,
  },
  descriptionMuted: {
    color: "#8E8E8E",
    fontSize: 14,
  },
  descriptionToggle: {
    marginTop: 10,
    alignSelf: "flex-start",
    backgroundColor: "#2A2A2A",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  descriptionToggleText: {
    color: "#F5F5F5",
    fontWeight: "700",
    fontSize: 12,
  },
  section: {
    marginTop: 18,
    paddingHorizontal: 12,
  },
  sectionTitle: {
    color: "#F3F3F3",
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 10,
  },
  emptyText: {
    color: "#999999",
  },
  commentCard: {
    borderWidth: 1,
    borderColor: "#2E2E2E",
    borderRadius: 12,
    backgroundColor: "#1A1A1A",
    padding: 10,
    marginBottom: 10,
  },
  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    marginRight: 8,
    backgroundColor: "#464646",
  },
  avatarFallback: {
    width: 26,
    height: 26,
    borderRadius: 13,
    marginRight: 8,
    backgroundColor: "#464646",
  },
  commentMetaWrap: {
    flex: 1,
  },
  commentAuthor: {
    color: "#F2F2F2",
    fontWeight: "700",
    fontSize: 13,
  },
  commentMeta: {
    color: "#A8A8A8",
    fontSize: 12,
    marginTop: 2,
  },
  commentBody: {
    color: "#E2E2E2",
    fontSize: 13,
    lineHeight: 19,
  },
  relatedCard: {
    flexDirection: "row",
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#2E2E2E",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#1A1A1A",
  },
  relatedThumb: {
    width: 140,
    height: 80,
    backgroundColor: "#111",
  },
  relatedMeta: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  relatedTitle: {
    color: "#F2F2F2",
    fontWeight: "700",
    fontSize: 13,
  },
  relatedChannel: {
    color: "#ADADAD",
    marginTop: 6,
    fontSize: 12,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0F0F0F",
    paddingHorizontal: 24,
  },
  stateText: {
    marginTop: 12,
    color: "#D5D5D5",
  },
  errorTitle: {
    color: "#FF8A8A",
    fontSize: 20,
    fontWeight: "700",
  },
  errorBody: {
    marginTop: 10,
    color: "#F6B5B5",
    textAlign: "center",
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: "#FF0033",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
