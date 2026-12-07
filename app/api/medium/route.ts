import { fetchMediumPosts } from "../../../lib/feeds/medium";

export async function GET() {
  try {
    return Response.json({ posts: await fetchMediumPosts() });
  } catch {
    return Response.json({ posts: [] }, { status: 503 });
  }
}
