/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
    "./lib/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: "#1B4D3E",
          deep: "#0F2E24",
          light: "#3E8E5A"
        },
        cream: "#F7F5F0",
        ink: "#22301F",
        gold: {
          DEFAULT: "#C08A2E",
          light: "#F7ECD3"
        },
        clay: {
          DEFAULT: "#B5482A",
          light: "#FBEAE3"
        },
        line: "#DEDACE"
      },
      fontFamily: {
        display: ["var(--font-body)", "sans-serif"],
        body: ["var(--font-body)", "sans-serif"]
      },
      borderRadius: {
        xl2: "18px"
      },
      boxShadow: {
        soft: "0 4px 20px rgba(15, 46, 36, 0.10)",
        strong: "0 16px 48px rgba(15, 46, 36, 0.22)"
      },
      keyframes: {
        "fade-in": { from: { opacity: 0 }, to: { opacity: 1 } },
        "pop-in": {
          from: { opacity: 0, transform: "scale(.96) translateY(6px)" },
          to: { opacity: 1, transform: "scale(1) translateY(0)" }
        },
        "slide-up": {
          from: { opacity: 0, transform: "translateY(10px)" },
          to: { opacity: 1, transform: "translateY(0)" }
        }
      },
      animation: {
        "fade-in": "fade-in .15s ease-out",
        "pop-in": "pop-in .18s cubic-bezier(.2,.8,.3,1.1)",
        "slide-up": "slide-up .2s ease-out"
      }
    }
  },
  plugins: []
};