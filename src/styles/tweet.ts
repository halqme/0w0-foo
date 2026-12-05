import { css } from "styled-system/css";
import { textLabel } from "./ui";

export const tweetClasses = {
  card: css({
    display: "flex",
    flexDirection: "column",
    gap: "2",
    borderWidth: "1px",
    borderColor: "line",
    rounded: "xl",
    bg: "surface",
    px: "5",
    py: "4",
    // Override prose blockquote styling.
    fontStyle: "normal",
    "& p": { my: "0" },
  }),
  author: css({ color: "ink" }),
  meta: textLabel,
  text: css({ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }),
} as const;
