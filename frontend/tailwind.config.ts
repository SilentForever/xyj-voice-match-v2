import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        vermilion: "#C9302C", // 朱红
        gold: "#E8B96B",      // 鎏金
        ink: "#1B1B2F",       // 玄黑
        rice: "#F4E9D8",      // 宣纸米
        cyan: "#5D7B8C",      // 远山青
      },
      fontFamily: {
        brush: ['"Ma Shan Zheng"', '"Noto Serif SC"', "serif"],
        serif: ['"Noto Serif SC"', "serif"],
        seal: ['"ZCOOL XiaoWei"', '"Noto Serif SC"', "serif"],
      },
      keyframes: {
        "scroll-unfurl": {
          "0%": { transform: "scaleX(0)", transformOrigin: "left" },
          "100%": { transform: "scaleX(1)", transformOrigin: "left" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "0.7" },
          "50%": { opacity: "1" },
        },
        "spin-slow": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "scroll-unfurl": "scroll-unfurl 800ms ease-out forwards",
        "pulse-soft": "pulse-soft 1.6s ease-in-out infinite",
        "spin-slow": "spin-slow 2.4s linear infinite",
        "fade-up": "fade-up 600ms ease-out forwards",
      },
    },
  },
  plugins: [],
};

export default config;
