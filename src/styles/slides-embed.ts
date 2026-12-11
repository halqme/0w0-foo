import { css } from "styled-system/css";
import { textLabel } from "./ui";

export const slidesEmbedClasses = {
  figure: css({
    display: "flex",
    flexDirection: "column",
    gap: "2",
  }),
  frame: css({
    display: "block",
    w: "full",
    aspectRatio: "16 / 9",
    borderWidth: "1px",
    borderColor: "line",
    rounded: "xl",
    bg: "surface",
  }),
  caption: textLabel,
} as const;
