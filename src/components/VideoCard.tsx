import { useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

type VideoCardProps = {
  video: {
    thumbnail: string;
    title: string;
    uploaderName: string;
  };
  onPress: () => void;
};

export default function VideoCard({ video, onPress }: VideoCardProps) {
  const [thumbFailed, setThumbFailed] = useState(false);

  return (
    <Pressable style={styles.card} onPress={onPress}>
      {thumbFailed || !video.thumbnail ? (
        <View style={styles.thumbnailFallback}>
          <Text style={styles.fallbackText}>No thumbnail</Text>
        </View>
      ) : (
        <Image
          source={{ uri: video.thumbnail }}
          style={styles.thumbnail}
          onError={() => setThumbFailed(true)}
        />
      )}

      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>
          {video.title}
        </Text>

        <Text style={styles.channel} numberOfLines={1}>
          {video.uploaderName}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    borderRadius: 14,
    backgroundColor: "#0B1220",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#18243B",
  },
  thumbnail: {
    width: "100%",
    height: 210,
    backgroundColor: "#0F172A",
  },
  thumbnailFallback: {
    width: "100%",
    height: 210,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackText: {
    color: "#94A3B8",
    fontWeight: "600",
  },
  info: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  title: {
    color: "#E2E8F0",
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 21,
  },
  channel: {
    marginTop: 6,
    color: "#93C5FD",
    fontSize: 13,
    fontWeight: "500",
  },
});
