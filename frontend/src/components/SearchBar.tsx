import { useState, type FormEvent, type KeyboardEvent } from "react";

interface SearchBarProps {
  tags: string[];
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  onClearTags: () => void;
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
        <input
          type="text"
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder='Add a concept, e.g. "dog" then "beach"'
        />
        <button type="submit">Add</button>
        {tags.length > 0 && (
          <button type="button" className="secondary-button" onClick={onClearTags}>
            Clear
          </button>
        )}
      </form>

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
