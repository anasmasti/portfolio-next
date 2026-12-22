import { feedCache } from "../../../lib/feeds/feed";
import { fetchMediumPosts } from "../../../lib/feeds/medium";

export async function GET() {
  try {
    return Response.json(
      { posts: await fetchMediumPosts() },
      { headers: feedCache }
    );
  } catch {
    return Response.json({ posts: [] }, { status: 503 });
  }
}
