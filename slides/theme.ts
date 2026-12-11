import { palette } from "../src/styles/palette.ts";

// The site's light colors, so a deck opened from 0w0.foo looks like the site.
// Fonts stay hinote's defaults, the browser's own system fonts.
export const theme = {
  colors: {
    bg: palette.graphite[25].value,
    fg: palette.graphite[875].value,
    accent: palette.jade[750].value,
    muted: palette.graphite[600].value,
    surface: palette.graphite[50].value,
    border: palette.graphite[100].value,
  },
};
