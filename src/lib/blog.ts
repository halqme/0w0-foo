import { getCollection, type CollectionEntry } from "astro:content";
import { isLivePost } from "./publish";

export async function getPublishedPosts(now = new Date()) {
  return getCollection("blog", ({ data }) => isLivePost(data, now));
}

export function sortPostsNewestFirst(posts: CollectionEntry<"blog">[]) {
  return posts.toSorted(
    (a, b) => b.data.published_at.valueOf() - a.data.published_at.valueOf(),
  );
}
