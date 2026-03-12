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

export default function VideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [videoUrl, setVideoUrl] = useState("");
  const [title, setTitle] = useState("");
  const [uploaderName, setUploaderName] = useState("");
  const [description, setDescription] = useState("");
  const [relatedVideos, setRelatedVideos] = useState<VideoSummary[]>([]);
  const [comments, setComments] = useState<VideoComment[]>([]);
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
      const [videoData, commentData] = await Promise.all([
        getVideoDetails(safeId),
        getVideoComments(safeId),
      ]);

      const stream =
        videoData.videoStreams.find((candidate) => !candidate.videoOnly) ??
        videoData.videoStreams[0];

      if (!stream?.url) {
        throw new Error("No playable stream returned by this instance.");
      }

      setVideoUrl(stream.url);
      setTitle(videoData.title);
      setUploaderName(videoData.uploaderName);
      setDescription(videoData.description);
      setRelatedVideos(videoData.relatedVideos.slice(0, 8));
      setComments(commentData.slice(0, 20));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to open video data.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [safeId]);

  useEffect(() => {
    void loadVideo();
  }, [loadVideo]);

  const player = useVideoPlayer(videoUrl, (videoPlayer) => {
    videoPlayer.play();
  });

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#0EA5E9" />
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
      <VideoView player={player} style={styles.video} />

      <Text style={styles.title}>{title || "Untitled video"}</Text>
      <Text style={styles.channel}>{uploaderName || "Unknown channel"}</Text>

      {description ? (
        <Text style={styles.description}>{description}</Text>
      ) : (
        <Text style={styles.descriptionMuted}>No description available.</Text>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Comments ({comments.length})</Text>
        {comments.length === 0 ? (
          <Text style={styles.emptyText}>No comments available.</Text>
        ) : (
          comments.map((comment, index) => (
            <View key={`${comment.author}-${index}`} style={styles.commentCard}>
              <View style={styles.commentHeader}>
                {comment.authorThumbnail ? (
                  <Image
                    source={{ uri: comment.authorThumbnail }}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={styles.avatarFallback} />
                )}
                <View style={styles.commentMetaWrap}>
                  <Text style={styles.commentAuthor}>{comment.author}</Text>
                  <Text style={styles.commentMeta}>
                    {comment.publishedText || "recent"} � {comment.likeCount}{" "}
                    likes
                  </Text>
                </View>
              </View>
              <Text style={styles.commentBody}>
                {comment.content || "(empty)"}
              </Text>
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
              <Image
                source={{ uri: related.thumbnail }}
                style={styles.relatedThumb}
              />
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
    backgroundColor: "#050816",
  },
  content: {
    paddingBottom: 32,
  },
  video: {
    width: "100%",
    height: 240,
    backgroundColor: "#000",
  },
  title: {
    color: "#F8FAFC",
    fontSize: 19,
    fontWeight: "800",
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  channel: {
    color: "#93C5FD",
    fontSize: 14,
    paddingHorizontal: 14,
    paddingTop: 8,
    fontWeight: "600",
  },
  description: {
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  descriptionMuted: {
    color: "#64748B",
    fontSize: 14,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  section: {
    marginTop: 18,
    paddingHorizontal: 14,
  },
  sectionTitle: {
    color: "#E2E8F0",
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 10,
  },
  emptyText: {
    color: "#64748B",
  },
  commentCard: {
    borderWidth: 1,
    borderColor: "#1E293B",
    borderRadius: 12,
    backgroundColor: "#0B1220",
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
    backgroundColor: "#334155",
  },
  avatarFallback: {
    width: 26,
    height: 26,
    borderRadius: 13,
    marginRight: 8,
    backgroundColor: "#334155",
  },
  commentMetaWrap: {
    flex: 1,
  },
  commentAuthor: {
    color: "#E2E8F0",
    fontWeight: "700",
    fontSize: 13,
  },
  commentMeta: {
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 2,
  },
  commentBody: {
    color: "#CBD5E1",
    fontSize: 13,
    lineHeight: 19,
  },
  relatedCard: {
    flexDirection: "row",
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#1E293B",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#0B1220",
  },
  relatedThumb: {
    width: 130,
    height: 76,
    backgroundColor: "#0F172A",
  },
  relatedMeta: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  relatedTitle: {
    color: "#E2E8F0",
    fontWeight: "700",
    fontSize: 13,
  },
  relatedChannel: {
    color: "#93C5FD",
    marginTop: 6,
    fontSize: 12,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#050816",
    paddingHorizontal: 24,
  },
  stateText: {
    marginTop: 12,
    color: "#CBD5E1",
  },
  errorTitle: {
    color: "#FCA5A5",
    fontSize: 20,
    fontWeight: "700",
  },
  errorBody: {
    marginTop: 10,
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
