import axios, { AxiosError } from "axios";
import Constants from "expo-constants";

interface InvidiousThumbnail {
  quality: string;
  url: string;
}

interface InvidiousVideoItem {
  type?: string;
  videoId?: string;
  title?: string;
  videoThumbnails?: InvidiousThumbnail[];
  author?: string;
}

interface InvidiousFormatStream {
  url: string;
  quality?: string;
  qualityLabel?: string;
  resolution?: string;
}

interface InvidiousAdaptiveFormat {
  url: string;
  resolution?: string;
  audioSampleRate?: string;
}

interface InvidiousCommentItem {
  author?: string;
  authorThumbnails?: InvidiousThumbnail[];
  content?: string;
  publishedText?: string;
  likeCount?: number;
}

interface InvidiousCommentsResponse {
  comments?: InvidiousCommentItem[];
}

interface InvidiousVideoDetail {
  videoId: string;
  title: string;
  description: string;
  author: string;
  videoThumbnails: InvidiousThumbnail[];
  formatStreams: InvidiousFormatStream[];
  adaptiveFormats: InvidiousAdaptiveFormat[];
  dashUrl?: string;
  hlsUrl?: string;
  recommendedVideos?: InvidiousVideoItem[];
}

type ApiResponse<T> = {
  data: T;
  instance: string;
};

export type VideoSummary = {
  id: string;
  url: string;
  thumbnail: string;
  title: string;
  uploaderName: string;
};

export type VideoComment = {
  author: string;
  content: string;
  likeCount: number;
  publishedText: string;
  authorThumbnail: string;
};

export type VideoDetailResult = {
  videoId: string;
  title: string;
  description: string;
  uploaderName: string;
  thumbnail: string;
  relatedVideos: VideoSummary[];
  playbackUrl: string;
  playbackType: "dash" | "hls" | "progressive";
  availableQualities: number[];
  qualityStreams: {
    key: string;
    label: string;
    quality: number | null;
    url: string;
  }[];
};

const SELF_HOSTED_INSTANCE = normalizeInstanceUrl(
  process.env.EXPO_PUBLIC_INVIDIOUS_URL ?? "",
);

const FALLBACK_INSTANCES = [
  "https://yewtu.be",
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://vid.puffyan.us",
  "https://inv.us.projectsegfau.lt",
  "https://invidious.private.coffee",
];

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
  Accept: "application/json",
};

const deadInstances = new Set<string>();
let resolvedInstance: string | null = null;

function buildUrl(instance: string, path: string): string {
  return `${instance.replace(/\/$/, "")}/api/v1${path}`;
}

function normalizeInstanceUrl(url: string): string {
  return url.trim().replace(/\/$/, "");
}

function resolveMediaUrl(url: string | undefined, instance: string): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("//")) return `https:${url}`;
  if (url.startsWith("/")) return `${instance}${url}`;
  return `${instance}/${url}`;
}

function extractIpFromText(value: string | undefined): string {
  if (!value) return "";
  const match = value.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/);
  return match?.[0] ?? "";
}

function getExpoLanCandidates(): string[] {
  const candidates: string[] = [];
  const hostUri = (Constants as { expoConfig?: { hostUri?: string } }).expoConfig
    ?.hostUri;
  const linkingUri = (Constants as { linkingUri?: string }).linkingUri;

  const hostIp = extractIpFromText(hostUri);
  const linkIp = extractIpFromText(linkingUri);

  if (hostIp) candidates.push(`http://${hostIp}:3000`);
  if (linkIp) candidates.push(`http://${linkIp}:3000`);

  return uniqueInstances(candidates);
}

function resolvePreferredInstances(): string[] {
  const preferred: string[] = [];
  if (SELF_HOSTED_INSTANCE) preferred.push(SELF_HOSTED_INSTANCE);
  preferred.push(...getExpoLanCandidates());
  return uniqueInstances(preferred);
}

async function loadRegistryInstances(): Promise<string[]> {
  if (SELF_HOSTED_INSTANCE) return [];

  try {
    type RegistryEntry = [string, { uri?: string; type?: string }];
    const { data } = await axios.get<RegistryEntry[]>(
      "https://api.invidious.io/instances.json?sort_by=health",
      {
        headers: HEADERS,
        timeout: 5_000,
      },
    );

    return data
      .filter(([, info]) => info.type === "https" && !!info.uri)
      .map(([, info]) => normalizeInstanceUrl(info.uri!))
      .slice(0, 20);
  } catch {
    return [];
  }
}

function uniqueInstances(instances: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of instances) {
    const instance = normalizeInstanceUrl(raw);
    if (!instance || seen.has(instance) || deadInstances.has(instance)) continue;
    seen.add(instance);
    result.push(instance);
  }

  return result;
}

function shouldMarkDead(status: number): boolean {
  return status === 0 || status === 403 || status === 404 || status >= 500;
}

async function apiGet<T>(path: string): Promise<ApiResponse<T>> {
  const preferred = resolvePreferredInstances();
  const registryInstances = await loadRegistryInstances();

  const candidates = uniqueInstances([
    ...(resolvedInstance ? [resolvedInstance] : []),
    ...preferred,
    ...FALLBACK_INSTANCES,
    ...registryInstances,
  ]);

  let lastError: unknown = null;

  for (const instance of candidates) {
    try {
      const { data } = await axios.get<T>(buildUrl(instance, path), {
        headers: HEADERS,
        timeout: 15_000,
      });
      resolvedInstance = instance;
      deadInstances.delete(instance);
      return { data, instance };
    } catch (error) {
      const status = (error as AxiosError).response?.status ?? 0;
      if (shouldMarkDead(status)) deadInstances.add(instance);
      lastError = error;
    }
  }

  deadInstances.clear();

  for (const instance of uniqueInstances([...preferred, ...FALLBACK_INSTANCES])) {
    try {
      const { data } = await axios.get<T>(buildUrl(instance, path), {
        headers: HEADERS,
        timeout: 15_000,
      });
      resolvedInstance = instance;
      return { data, instance };
    } catch (error) {
      lastError = error;
    }
  }

  const status = (lastError as AxiosError | null)?.response?.status;

  if (SELF_HOSTED_INSTANCE.includes("127.0.0.1") || SELF_HOSTED_INSTANCE.includes("localhost")) {
    throw new Error(
      "Self-hosted URL uses localhost/127.0.0.1. On a real phone, use your PC LAN IP in EXPO_PUBLIC_INVIDIOUS_URL.",
    );
  }

  throw new Error(
    status
      ? `No working Invidious API instance is available right now (status ${status}).`
      : "No working Invidious API instance is available right now.",
  );
}

function pickThumbnail(
  thumbnails: InvidiousThumbnail[] | undefined,
  instance: string,
): string {
  const preferredOrder = [
    "maxres",
    "maxresdefault",
    "sddefault",
    "high",
    "medium",
    "default",
    "start",
  ];

  for (const quality of preferredOrder) {
    const match = thumbnails?.find((thumbnail) => thumbnail.quality === quality);
    if (match?.url) return resolveMediaUrl(match.url, instance);
  }

  return resolveMediaUrl(thumbnails?.[0]?.url, instance);
}

function toVideoSummary(item: InvidiousVideoItem, instance: string): VideoSummary {
  return {
    id: item.videoId ?? "",
    url: `/watch?v=${item.videoId ?? ""}`,
    thumbnail: pickThumbnail(item.videoThumbnails, instance),
    title: item.title ?? "Untitled video",
    uploaderName: item.author ?? "Unknown channel",
  };
}

function keepVideoItems(items: unknown): InvidiousVideoItem[] {
  if (!Array.isArray(items)) return [];
  return (items as InvidiousVideoItem[]).filter(
    (item) => !!item.videoId && (!item.type || item.type === "video"),
  );
}

function parseResolution(value: string | undefined): number {
  if (!value) return 0;
  const match = value.match(/(\d{3,4})p/i);
  if (!match) return 0;
  return Number.parseInt(match[1], 10);
}

function qualityName(height: number): string {
  if (height >= 2160) return "Ultra HD (2160p)";
  if (height >= 1440) return "2K (1440p)";
  if (height >= 1080) return "Full HD (1080p)";
  if (height >= 720) return "HD (720p)";
  if (height >= 480) return "Standard (480p)";
  return `${height}p`;
}

export async function getTrendingVideos(): Promise<VideoSummary[]> {
  let response: ApiResponse<InvidiousVideoItem[]>;

  try {
    response = await apiGet<InvidiousVideoItem[]>("/trending?region=US");
  } catch {
    response = await apiGet<InvidiousVideoItem[]>("/trending");
  }

  const videos = keepVideoItems(response.data).map((item) =>
    toVideoSummary(item, response.instance),
  );

  if (videos.length > 0) return videos;
  return getPopularVideos();
}

export async function getPopularVideos(): Promise<VideoSummary[]> {
  const { data, instance } = await apiGet<InvidiousVideoItem[]>("/popular");
  return keepVideoItems(data).map((item) => toVideoSummary(item, instance));
}

export async function searchVideos(query: string): Promise<VideoSummary[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const { data, instance } = await apiGet<InvidiousVideoItem[]>(
    `/search?q=${encodeURIComponent(trimmed)}&type=video&sort_by=relevance`,
  );
  return keepVideoItems(data).map((item) => toVideoSummary(item, instance));
}

export async function getVideoDetails(videoId: string): Promise<VideoDetailResult> {
  const { data, instance } = await apiGet<InvidiousVideoDetail>(`/videos/${videoId}`);

  const dashUrl = resolveMediaUrl(data.dashUrl, instance);
  const hlsUrl = resolveMediaUrl(data.hlsUrl, instance);

  const progressive = (data.formatStreams ?? [])
    .filter((stream) => !!stream.url)
    .map((stream) => resolveMediaUrl(stream.url, instance));

  const availableQualities = Array.from(
    new Set(
      [
        ...(data.adaptiveFormats ?? [])
          .filter((stream) => !stream.audioSampleRate)
          .map((stream) => parseResolution(stream.resolution)),
        ...(data.formatStreams ?? []).map((stream) =>
          parseResolution(stream.resolution ?? stream.qualityLabel ?? stream.quality),
        ),
      ].filter((value) => value >= 360),
    ),
  ).sort((a, b) => b - a);

  const playbackUrl = dashUrl || hlsUrl || progressive[0] || "";
  const playbackType: VideoDetailResult["playbackType"] = dashUrl
    ? "dash"
    : hlsUrl
      ? "hls"
      : "progressive";

  const relatedVideos = keepVideoItems(data.recommendedVideos).map((item) =>
    toVideoSummary(item, instance),
  );

  const progressiveSources = (data.formatStreams ?? [])
    .filter((stream) => !!stream.url)
    .map((stream) => {
      const quality = parseResolution(
        stream.resolution ?? stream.qualityLabel ?? stream.quality,
      );
      return {
        quality,
        url: resolveMediaUrl(stream.url, instance),
      };
    })
    .filter((source) => source.quality >= 240)
    .sort((a, b) => b.quality - a.quality);

  const seenQualities = new Set<number>();
  const qualityStreams: VideoDetailResult["qualityStreams"] = [];

  if (playbackUrl) {
    qualityStreams.push({
      key: "auto",
      label: "Auto",
      quality: null,
      url: playbackUrl,
    });
  }

  for (const source of progressiveSources) {
    if (seenQualities.has(source.quality)) continue;
    seenQualities.add(source.quality);
    qualityStreams.push({
      key: `h-${source.quality}`,
      label: qualityName(source.quality),
      quality: source.quality,
      url: source.url,
    });
  }

  return {
    videoId: data.videoId,
    title: data.title,
    description: data.description ?? "",
    uploaderName: data.author ?? "Unknown channel",
    thumbnail: pickThumbnail(data.videoThumbnails, instance),
    relatedVideos,
    playbackUrl,
    playbackType,
    availableQualities,
    qualityStreams,
  };
}

export async function getVideoComments(videoId: string): Promise<VideoComment[]> {
  const { data, instance } = await apiGet<InvidiousCommentsResponse | InvidiousCommentItem[]>(
    `/comments/${videoId}`,
  );

  const items = Array.isArray(data) ? data : (data.comments ?? []);

  return items.map((comment) => ({
    author: comment.author ?? "Unknown",
    content: comment.content ?? "",
    likeCount: comment.likeCount ?? 0,
    publishedText: comment.publishedText ?? "",
    authorThumbnail: pickThumbnail(comment.authorThumbnails ?? [], instance),
  }));
}





