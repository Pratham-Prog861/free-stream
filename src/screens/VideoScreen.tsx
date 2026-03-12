import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { VideoView, useVideoPlayer } from "expo-video";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { getVideoDetails } from "../services/invidiousApi";

type Props = NativeStackScreenProps<any, any>;

export default function VideoScreen({ route }: Props) {
  const { id } = route.params as { id: string };

  const [videoUrl, setVideoUrl] = useState("");

  useEffect(() => {
    loadVideo();
  }, []);

  const loadVideo = async () => {
    const data = await getVideoDetails(id);

    // videoOnly streams have no audio (DASH); pick the first with both audio+video
    const stream =
      data.videoStreams.find((s: any) => !s.videoOnly) ?? data.videoStreams[0];
    setVideoUrl(stream.url);
  };

  const player = useVideoPlayer(videoUrl, (player) => {
    player.play();
  });

  return (
    <View style={styles.container}>
      {videoUrl && <VideoView player={player} style={styles.video} />}

      <Text style={styles.title}>Video Player</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  video: {
    width: "100%",
    height: 250,
  },

  title: {
    padding: 10,
    fontSize: 18,
  },
});
