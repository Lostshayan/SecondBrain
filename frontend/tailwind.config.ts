import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#0b0e14",
        panel: "#111622",
        elevated: "#181f2e",
        border: "#232c40",
        accent: "#6366f1",
      },
    },
  },
  plugins: [],
};

export default config;
