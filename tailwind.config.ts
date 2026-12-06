import type { Config } from "tailwindcss";

// Theme tokens: these colour names read a CSS variable, with Tailwind's own value as the fallback.
// Dark mode (the default) leaves the variables unset, so the site looks as before; `html.light` sets
// them (app/globals.css). Elements with the `theme-fixed` class (landing page, admin) reset them.
// For a colour that must not change with the theme (e.g. text on top of a picture), use an arbitrary
// value such as text-[#fff].
const tok = (name: string, rgb: string) => `rgb(var(--c-${name}, ${rgb}) / <alpha-value>)`;

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        black: tok("black", "0 0 0"),
        white: tok("white", "255 255 255"),
        zinc: {
          200: tok("zinc-200", "228 228 231"),
          300: tok("zinc-300", "212 212 216"),
          400: tok("zinc-400", "161 161 170"),
          500: tok("zinc-500", "113 113 122"),
          600: tok("zinc-600", "82 82 91"),
          700: tok("zinc-700", "63 63 70"),
          800: tok("zinc-800", "39 39 42"),
          900: tok("zinc-900", "24 24 27"),
        },
        gray: {
          300: tok("gray-300", "209 213 219"),
          800: tok("gray-800", "31 41 55"),
        },
        amber: {
          200: tok("amber-200", "253 230 138"),
        },
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
};
export default config;
