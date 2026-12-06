"use client";

import { useEffect, useState } from "react";
import { IoMoonOutline, IoSunnyOutline } from "react-icons/io5";

// Must match the key read by the script in app/layout.tsx.
export const THEME_KEY = "sqcf-theme";

/** Sun/moon button that switches the public site between dark (default) and light mode. */
const ThemeToggle = ({ colorClass = "text-zinc-300 hover:text-white" }) => {
  const [light, setLight] = useState(false);

  // The class on <html> was set before paint (layout.tsx); read it after mount.
  useEffect(() => {
    setLight(document.documentElement.classList.contains("light"));
  }, []);

  const toggle = () => {
    const next = !light;
    document.documentElement.classList.toggle("light", next);
    try {
      localStorage.setItem(THEME_KEY, next ? "light" : "dark");
    } catch {
      // private mode etc.: the choice lasts for this page only
    }
    setLight(next);
  };

  const label = light ? "Switch to dark mode" : "Switch to light mode";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center w-10 h-10 rounded-lg text-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 ${colorClass}`}
    >
      {light ? <IoMoonOutline /> : <IoSunnyOutline />}
    </button>
  );
};

export default ThemeToggle;
