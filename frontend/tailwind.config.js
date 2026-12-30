/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#F0F4F8",
          100: "#DCE5EE",
          200: "#B8CBDD",
          300: "#89A6C4",
          400: "#587DA6",
          500: "#2C5682",
          600: "#1B3F66",
          700: "#0F2942",
          800: "#0A1D30",
          900: "#06121E",
        },
        emerald: {
          50: "#ECFDF5",
          100: "#D1FAE5",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
          800: "#065F46",
        },
        accent: {
          50: "#FFF7ED",
          100: "#FFEDD5",
          500: "#EA580C",
          600: "#C2410C",
        },
      },
      fontFamily: {
        sans: ['"Instrument Sans"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      transitionTimingFunction: {
        calm: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
