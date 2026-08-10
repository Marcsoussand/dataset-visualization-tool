import { useState, type FormEvent, type KeyboardEvent } from "react";

interface SearchBarProps {
  tags: string[];
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  onClearTags: () => void;
}

function SearchIcon() {
  return (
    <svg
      className="search-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

export function SearchBar({ tags, onAddTag, onRemoveTag, onClearTags }: SearchBarProps) {
  const [inputValue, setInputValue] = useState("");

  function submitTag(rawValue: string) {
    const value = rawValue.trim().toLowerCase();
    if (!value || tags.includes(value)) {
      return;
    }
    onAddTag(value);
    setInputValue("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitTag(inputValue);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && inputValue === "" && tags.length > 0) {
      onRemoveTag(tags[tags.length - 1]);
    }
  }

  return (
    <div className="search-panel">
      <form className="search-form" onSubmit={handleSubmit}>
        <div className="search-input-wrapper">
          <SearchIcon />
          <input
            type="text"
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder='Add a concept, e.g. "dog" then "beach"'
          />
        </div>
        <button type="submit" className="btn-primary">
          Add
        </button>
        {tags.length > 0 && (
          <button type="button" className="secondary-button" onClick={onClearTags}>
            Clear
          </button>
        )}
      </form>
      <p className="search-hint">Press Enter to add · Backspace to remove the last tag</p>

      {tags.length > 0 && (
        <div className="tag-list">
          {tags.map((tag) => (
            <span key={tag} className="search-tag">
              {tag}
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() => onRemoveTag(tag)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
