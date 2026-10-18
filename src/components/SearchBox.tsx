import { useEffect, useId, useRef, useState } from 'react';
import { findQuest, type SearchResult } from '../lib/search';

interface Props {
  onSelect: (r: SearchResult) => void;
  autoFocus?: boolean;
  large?: boolean;
  /** Whether "/" focuses this box; only one box on the page should claim it. */
  shortcut?: boolean;
}

// Spoiler-free search: no suggestions while typing. Enter the full quest name and press Enter.
export default function SearchBox({ onSelect, autoFocus, large, shortcut }: Props) {
  const [term, setTerm] = useState('');
  const [notFound, setNotFound] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();

  // "/" focuses search from anywhere, like many search-first sites.
  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcut]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!term.trim()) return;
    const found = findQuest(term);
    if (!found) {
      setNotFound(term.trim());
      return;
    }
    onSelect(found);
    setTerm('');
    setNotFound(null);
    inputRef.current?.blur();
  }

  return (
    <form className={`search ${large ? 'search-large' : ''}`} role="search" onSubmit={submit}>
      <input
        ref={inputRef}
        type="text"
        aria-label="Quest name"
        aria-describedby={notFound ? hintId : undefined}
        aria-invalid={notFound ? true : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Search for a quest name"
        value={term}
        autoFocus={autoFocus}
        onChange={(e) => {
          setTerm(e.target.value);
          setNotFound(null);
        }}
        onBlur={() => setNotFound(null)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') inputRef.current?.blur();
        }}
      />
      {shortcut && (
        <kbd className="search-kbd" aria-hidden="true">
          /
        </kbd>
      )}
      <button type="submit" className="search-icon" aria-label="Search">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </button>
      {notFound && (
        <p className="search-hint" id={hintId} role="alert">
          No quest is named “{notFound}”. Copy the full name from your Journal.
        </p>
      )}
    </form>
  );
}
