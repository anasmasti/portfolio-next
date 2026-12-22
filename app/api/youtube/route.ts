import { feedCache } from "../../../lib/feeds/feed";
import { fetchYouTubeVideos } from "../../../lib/feeds/youtube";

export async function GET() {
  try {
    return Response.json(
      { videos: await fetchYouTubeVideos() },
      { headers: feedCache }
    );
  } catch {
    return Response.json({ videos: [] }, { status: 503 });
  }
}
