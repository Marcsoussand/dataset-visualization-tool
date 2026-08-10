import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { semanticSearch } from "../api/client";
import { ImageCard } from "../components/ImageCard";
import type { SearchResponse } from "../types/api";

const RESULT_LIMIT = 24;

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryParam = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(queryParam);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!queryParam.trim()) {
      setResults(null);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    semanticSearch(queryParam, RESULT_LIMIT, controller.signal)
      .then(setResults)
      .catch((fetchError: Error) => {
        if (fetchError.name === "AbortError") {
          return;
        }
        setError(fetchError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [queryParam]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchParams({});
      return;
    }
    setSearchParams({ q: trimmed });
  }

  return (
    <section>
      <div className="page-heading">
        <h2>Semantic search</h2>
        <p>Search images with natural language. Similarity scores show CLIP ranking.</p>
      </div>

      <form className="search-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder='Try "a dog running on the beach"'
        />
        <button type="submit" disabled={loading}>
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {error && <p className="status-message error">{error}</p>}

      {!queryParam && !loading && (
        <p className="status-message">Enter a query to search the dataset.</p>
      )}

      {results && (
        <>
          <p className="results-summary">
            Top {results.results.length} results for "{results.query}"
          </p>
          <div className="image-grid">
            {results.results.map((item) => (
              <ImageCard
                key={item.image_id}
                id={item.image_id}
                imageUrl={item.image_url}
                previewCaption={item.preview_caption}
                score={item.score}
                meta={`${item.width}×${item.height}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
