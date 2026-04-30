import type { Config } from "tailwindcss";

// stitch 디자인 시스템 기반 설정
// 참고: .claude/skills/design-guide.md 섹션 2
const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary:            "#94a9ad",
        accent:             "#d7ceb2",
        "background-light": "#f7f7f7",
        "background-dark":  "#181a1a",
        "neutral-text":     "#333333",
        "neutral-border":   "#E0E0E0",
      },
      fontFamily: {
        display: ["Inter", "sans-serif"],
      },
      borderRadius: {
        DEFAULT: "0.125rem",
        lg:      "0.25rem",
        xl:      "0.5rem",
        full:    "0.75rem",
      },
    },
  },
  plugins: [],
};
export default config;
