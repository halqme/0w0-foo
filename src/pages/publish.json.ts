import type { APIRoute } from "astro";
import { getPublishedPosts } from "../lib/blog";
import { calendarDate, PUBLISH_TIME_ZONE } from "../lib/publish";

export const GET: APIRoute = async () => {
  const now = new Date();
  const posts = await getPublishedPosts(now);
  const body = {
    timezone: PUBLISH_TIME_ZONE,
    asOf: calendarDate(now),
    slugs: posts.map((post) => post.id).toSorted(),
  };
  return new Response(`${JSON.stringify(body)}\n`, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
};
