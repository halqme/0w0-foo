import { css } from "styled-system/css";

export const tweetClasses = {
  // `not-prose` drops the article blockquote rule and quote spacing.
  card: `not-prose ${css({
    display: "flex",
    flexDirection: "column",
    gap: "3",
    my: "6",
    borderWidth: "1px",
    borderColor: "line",
    rounded: "xl",
    bg: "surface",
    px: "5",
    py: "4",
    color: "ink",
    fontStyle: "normal",
    "& a": {
      color: "inherit",
      textDecorationLine: "underline",
      textDecorationColor: "line",
      textUnderlineOffset: "4px",
      "@media (hover: hover) and (pointer: fine)": {
        _hover: { textDecorationColor: "currentColor" },
      },
      _focusVisible: { textDecorationColor: "currentColor" },
    },
  })}`,
  header: css({
    display: "flex",
    alignItems: "center",
    gap: "3",
  }),
  avatar: css({
    flexShrink: "0",
    w: "9",
    h: "9",
    m: "0",
    rounded: "full",
    bg: "surface.muted",
    outlineStyle: "solid",
    outlineWidth: "1px",
    outlineOffset: "-1px",
    outlineColor: "line.overlay",
  }),
  identity: css({
    display: "flex",
    flexDirection: "column",
    minW: "0",
    fontSize: "sm",
    lineHeight: "1.4",
  }),
  author: css({ color: "ink", overflowWrap: "anywhere" }),
  handle: css({ fontFamily: "mono", fontSize: "xs", color: "muted" }),
  text: css({
    fontSize: "sm",
    lineHeight: "1.8",
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  }),
  meta: css({
    fontSize: "xs",
    lineHeight: "relaxed",
    color: "muted",
  }),
} as const;
