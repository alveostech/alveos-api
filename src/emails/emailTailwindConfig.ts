import type { TailwindConfig } from "react-email"

// The app's palette: neutral zinc, black actions, the logo's gold as the accent
export const emailTailwindConfig: TailwindConfig = {
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "Arial", "sans-serif"],
      },
      colors: {
        "background-canvas": "#F4F4F5",
        "surface-neutral": "#FFFFFF",
        "border-neutral": "#E4E4E7",
        "text-neutral": "#18181B",
        "text-neutral-subtle": "#71717A",
        "surface-action": "#000000",
        "text-action": "#FFFFFF",
        "accent-gold": "#EFC71C",
      },
    },
  },
}
