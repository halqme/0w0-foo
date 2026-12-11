import { defineHastPlugin } from "satteri";
import { createHash } from "node:crypto";
import type { Element, ElementContent, Properties } from "hast";

import { tweetId, type TweetData } from "../lib/tweet";
import { tweetClasses } from "../styles/tweet";

function h(
  tagName: string,
  properties: Properties,
  children: ElementContent[] = [],
): Element {
  return { type: "element", tagName, properties, children };
}

const text = (value: string): ElementContent => ({ type: "text", value });

const dateFormat = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "medium",
  timeZone: "Asia/Tokyo",
});

function renderTweet(tweet: TweetData): Element {
  return h("blockquote", { className: [tweetClasses.card], cite: tweet.url }, [
    h("div", { className: [tweetClasses.header] }, [
      ...(tweet.avatar
        ? [
            h("img", {
              alt: "",
              className: [tweetClasses.avatar],
              loading: "lazy",
              width: 36,
              height: 36,
              src: tweet.avatar,
            }),
          ]
        : []),
      h("p", { className: [tweetClasses.identity] }, [
        h("span", { className: [tweetClasses.author] }, [text(tweet.name)]),
        h("span", { className: [tweetClasses.handle] }, [
          text(`@${tweet.screenName}`),
        ]),
      ]),
    ]),
    h(
      "p",
      { className: [tweetClasses.text] },
      tweet.parts.map((part) =>
        part.href
          ? h("a", { href: part.href }, [text(part.text)])
          : text(part.text),
      ),
    ),
    h("p", { className: [tweetClasses.meta] }, [
      h("a", { href: tweet.url }, [
        h("time", { dateTime: tweet.createdAt }, [
          text(dateFormat.format(new Date(tweet.createdAt))),
        ]),
      ]),
      text(" · X"),
    ]),
  ]);
}

// Matches a paragraph that is exactly `@[tweet](https://x.com/user/status/id)`.
export function createTweetPlugin(tweets: Record<string, TweetData>) {
  // Astro's content cache cannot see captured values.
  const digest = createHash("sha256")
    .update(
      JSON.stringify(
        Object.entries(tweets).toSorted(([a], [b]) => a.localeCompare(b)),
      ),
    )
    .digest("hex");
  return defineHastPlugin({
    element: {
      filter: [],
      visit(node, ctx) {
        if (node.tagName !== "p" || node.children.length !== 2) return;
        const [marker, link] = node.children;
        if (marker.type !== "text" || marker.value !== "@") return;
        if (link.type !== "element" || link.tagName !== "a") return;
        if (ctx.textContent(link) !== "tweet") return;
        const href = link.properties?.href;
        if (typeof href !== "string") return;
        const id = tweetId(href);
        if (!id) return;
        const tweet = tweets[id];
        if (tweet?.avatar) {
          // Satteri's image-marker runs after this plugin and delegates to Astro getImage().
          const astro = ctx.data.astro as
            | { localImagePaths: Set<string> }
            | undefined;
          astro?.localImagePaths.add(tweet.avatar);
        }
        ctx.replaceNode(
          node,
          tweet
            ? renderTweet(tweet)
            : h("p", {}, [h("a", { href }, [text(href)])]),
        );
      },
    },
    name: `tweet-v3-${digest}`,
  });
}
