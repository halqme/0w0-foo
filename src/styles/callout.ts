import { css } from "styled-system/css";

// The box is shared by callouts and `> details` disclosures.
const box = css({
  my: "6",
  px: "4",
  py: "3",
  rounded: "lg",
  bg: "surface.muted",
  color: "ink",
});

export const calloutClasses = {
  box,
  root: `${box} ${css({
    display: "flex",
    flexDirection: "column",
    gap: "2",
    "& > *": { my: "0" },
  })}`,
  title: css({
    display: "flex",
    alignItems: "center",
    gap: "2",
    fontFamily: "emphasis",
  }),
  // A closed disclosure must not keep a gap under its summary, so the body pads itself.
  summary: css({
    cursor: "pointer",
    listStyle: "none",
    userSelect: "none",
    "&::-webkit-details-marker": { display: "none" },
  }),
  body: css({
    display: "flex",
    flexDirection: "column",
    gap: "2",
    pt: "2",
    "& > *": { my: "0" },
  }),
} as const;
