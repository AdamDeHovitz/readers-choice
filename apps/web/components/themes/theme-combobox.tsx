"use client";

import { useEffect, useState } from "react";
import { matchingThemeNames } from "@readers-choice/core/themes";
import { Input } from "@/components/ui/input";
import { getThemeSuggestions } from "@/app/actions/themes";

interface ThemeComboboxProps {
  bookClubId: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
}

export function ThemeCombobox({
  bookClubId,
  value,
  onChange,
  placeholder = "e.g., Science Fiction, Historical Fiction...",
  disabled = false,
  id = "theme",
}: ThemeComboboxProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  // Until something is typed, offer every theme, not just the one already set.
  const [typed, setTyped] = useState("");
  const filteredSuggestions = matchingThemeNames(suggestions, typed);

  useEffect(() => {
    async function loadSuggestions() {
      const result = await getThemeSuggestions({ bookClubId });
      setSuggestions(result.success ? result.data : []);
    }
    // Only a convenience: without them, the theme can still be typed.
    loadSuggestions().catch(() => setSuggestions([]));
  }, [bookClubId]);

  function handleInputChange(newValue: string) {
    onChange(newValue);
    setTyped(newValue);
    setShowSuggestions(true);
  }

  function handleSuggestionClick(theme: string) {
    onChange(theme);
    setShowSuggestions(false);
  }

  return (
    <div className="relative">
      <Input
        id={id}
        type="text"
        value={value}
        onChange={(e) => handleInputChange(e.target.value)}
        onFocus={() => setShowSuggestions(true)}
        onBlur={() => {
          // Delay hiding to allow click on suggestion
          setTimeout(() => setShowSuggestions(false), 200);
        }}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
      />
      {showSuggestions && filteredSuggestions.length > 0 && (
        <div className="border-border bg-card absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border shadow-lg">
          {filteredSuggestions.map((theme, index) => (
            <button
              key={index}
              type="button"
              onClick={() => handleSuggestionClick(theme)}
              className="hover:bg-cream-100 font-inria text-dark-900 w-full px-4 py-2 text-left text-sm first:rounded-t-lg last:rounded-b-lg"
            >
              {theme}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
