import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        elvora: {
          blue: "#3A6B4C",
          "blue-hover": "#2D553C",
          primary: "#3A6B4C",
          "primary-hover": "#2D553C",
          ink: "#1D1D1D",
          navy: "#162B1D",
          heading: "#1A1B19",
          body: "#4D4F4A",
          muted: "#757771",
          bg: "#EBE9E5",
          shell: "#F4F3EF",
          card: "#FAFAF7",
          border: "#E3E1DC",
          sage: "#E5F0E5",
          "sage-dark": "#446F53",
          sand: "#E5DAB9",
          mist: "#C8D9DD",
          lavender: "#B7B3D7",
          teal: "#3A6B4C",
          success: "#2F6644",
          warning: "#C9822B",
          error: "#C84B3C",
        },
        brand: {
          50: "#F1F6F2",
          100: "#E1ECE3",
          200: "#C5DBC9",
          300: "#9CC2A5",
          400: "#6FA37D",
          500: "#4A805A",
          600: "#3A6B4C",
          700: "#2E553D",
          800: "#244330",
          900: "#1C3425",
          950: "#112117",
        },
      },
      borderRadius: {
        "3xl": "1.5rem",
        "4xl": "2rem",
      },
    },
  },
  plugins: [],
};
export default config;
