import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { FlatList, View } from "react-native";
import VideoCard from "../components/VideoCard";
import { getTrendingVideos, VideoSummary } from "../services/invidiousApi";

type HomeScreenProps = {
  navigation: NativeStackNavigationProp<any>;
};

export default function HomeScreen({ navigation }: HomeScreenProps) {
  const [videos, setVideos] = useState<VideoSummary[]>([]);

  useEffect(() => {
    loadVideos();
  }, []);

  const loadVideos = async () => {
    const data = await getTrendingVideos();
    setVideos(data);
  };

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={videos}
        keyExtractor={(item, index) => item.url || String(index)}
        renderItem={({ item }) => (
          <VideoCard
            video={item}
            onPress={() =>
              navigation.navigate("Video", {
                id: item.url.split("v=")[1],
              })
            }
          />
        )}
      />
    </View>
  );
}
