import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

const KEY = "incarnation_theme";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(window.localStorage.getItem(KEY) === "dark"); }, []);
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  const toggle = () => { const next = !dark; setDark(next); window.localStorage.setItem(KEY, next ? "dark" : "light"); };
  return <Button variant="ghost" size="icon" onClick={toggle} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} aria-pressed={dark}>{dark ? <Sun /> : <Moon />}</Button>;
}
