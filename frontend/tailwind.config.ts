import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17201b",
        paper: "#f7f4ee",
        mint: "#d7f5e7",
        line: "#d7ddd4",
        steel: "#49635a",
        coral: "#e76f51"
      },
      boxShadow: {
        soft: "0 14px 40px rgba(23, 32, 27, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
