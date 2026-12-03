"use client";

import { useEffect, useState } from "react";

const THEMES = ["dark", "light", "aurora"];
const KEY = "eclipse-theme";

export function ThemeSwitcher() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const stored = THEMES.indexOf(window.localStorage.getItem(KEY) ?? "");
    if (stored > 0) {
      setIndex(stored);
      document.documentElement.dataset.theme = THEMES[stored];
    }
  }, []);
  function next() {
    const following = (index + 1) % THEMES.length;
    setIndex(following);
    document.documentElement.dataset.theme = THEMES[following];
    window.localStorage.setItem(KEY, THEMES[following]);
  }
  return <button type="button" className="theme-toggle" aria-label="Change appearance" onClick={next}>
    {THEMES.map((_, i) => <span key={i} className={i === index ? "dot on" : "dot"} aria-hidden="true" />)}
  </button>;
}
