import { css } from "styled-system/css";
import { focused } from "./ui";

export const linkCardClasses = {
  // `not-prose` keeps article image margins and link underlines off the card.
  card: `not-prose ${css({
    display: "flex",
    flexDirection: "column",
    my: "6",
    overflow: "hidden",
    borderWidth: "1px",
    borderColor: "line",
    rounded: "xl",
    bg: "surface",
    color: "ink",
    textDecoration: "none",
    _motionSafe: {
      transitionProperty: "border-color",
      transitionDuration: "fast",
    },
    "@media (hover: hover) and (pointer: fine)": {
      _hover: { borderColor: "muted" },
    },
  })} ${focused}`,
  imageContainer: css({
    display: "block",
    position: "relative",
    aspectRatio: "1200 / 630",
    overflow: "hidden",
    bg: "surface.muted",
  }),
  image: css({
    position: "absolute",
    inset: "0",
    display: "block",
    h: "full",
    w: "full",
    m: "0",
    objectFit: "cover",
  }),
  body: css({
    display: "flex",
    flexDirection: "column",
    gap: "1",
    px: "4",
    py: "3",
    borderTopWidth: "1px",
    borderColor: "line",
  }),
  title: css({
    fontSize: "sm",
    lineHeight: "1.6",
    color: "ink",
    lineClamp: "2",
    overflowWrap: "anywhere",
  }),
  host: css({
    fontFamily: "mono",
    fontSize: "xs",
    lineHeight: "relaxed",
    color: "muted",
  }),
} as const;
