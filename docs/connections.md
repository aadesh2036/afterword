# Connections

[Watch the demo](branding/connections-demo.mp4) featuring example reflections from *Atomic Habits* and *Deep Work* in a simulated mobile session.

Save a reflection as usual. Journal shows connections when ideas from different books have something specific in common or offer contrasting perspectives. Select either book to read the original. Dismissal hides that pair without changing the journal.

## Backend setup

Use the [existing API setup](../README.md#start-the-express-api) with `MONGODB_URI` pointing to Atlas or a replica set. Keep `SARVAM_API_KEY` on the server. Saving or editing a reflection starts background processing that can consume Sarvam credits. To include existing journals gradually, processing a new reflection can also enqueue one older, unprocessed reflection from another book.

| Optional backend setting | Default | Meaning |
| --- | --- | --- |
| `CONNECTION_VECTOR_MIN` | 0.8 | Minimum Atlas vectorSearchScore on the 0–1 scale |
| `CONNECTION_CONCEPT_MIN` | 0.15 | Minimum fraction of distinct terms shared across both sets |
| `CONNECTION_PRISM` | false | Set to `true` to score candidate pairs before explanation |
| `CONNECTION_PRISM_MIN` | 0.65 | Minimum Prism probability for a meaningful relationship |

The API creates ordinary indexes on startup, including owner and discovery status, separate concept and keyword indexes, the visible feed and a unique owner plus sorted reflection pair. In Atlas create an **Atlas Vector Search** index named `reflection_similarity` on the `items` collection in the configured database (default `afterword`). Use the JSON editor and wait for the index to become ready.

```json
{
  "fields": [
    { "type": "vector", "path": "insight.embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "owner" },
    { "type": "filter", "path": "book" },
    { "type": "filter", "path": "kind" }
  ]
}
```

## Discovery

1. The reflection save commits first. Sarvam 105B receives the approved note or original reflection. The API validates one central insight, concepts and keywords and embeds that record with a timestamp in the existing item. The item supplies the reflection ID, book and owner. The original stays intact.
2. [EmbeddingGemma 2](https://docs.sarvam.ai/api/token-factory/models/embeddinggemma-2) receives the standalone insight with the sentence similarity prefix through `/v2/embeddings`. Atlas searches for up to three reflections from this reader's other books. If embeddings or vector search are unavailable, or the search returns no hits, MongoDB ranks exact concept and keyword overlap using Jaccard similarity. This can miss synonyms. Low vector scores alone do not trigger fallback.
3. Optional [Sarvam Prism](https://docs.sarvam.ai/api/token-factory/models/sarvam-prism) scores the pairs in one request to `/v2/systemone`. If scoring fails, candidates continue to the mandatory 105B check. Only insight texts go to these comparison steps. The model can return zero links. The API validates relation types and references before saving. Editing a source invalidates its links and starts discovery again. Deleting a source or book removes its links.

## Operations and verification

Discovery runs serially per reader in each API process. MongoDB stores pending, processing, done or failed status. A new save or feed request resumes pending work after a restart. Use a persistent API process. A failed 105B call leaves the reflection readable.

- Authenticated `GET /connections` returns the latest 50 visible cards, `pending` and `retry`. Each card includes both sources. Open one with `GET /books/:book/items/:item`.
- `DELETE /connections/:id` persists dismissal for the reader.
- `POST /connections/retry` requeues one failed task or a claim older than three minutes. The limit is five requests per reader per minute.

Run `npm test` in `backend/` for MongoDB transaction and fallback tests with simulated provider responses and vector hits. For a live check, save related reflections under two different books, open Journal and open both sources. Dismiss the card and reload. Check that a second account cannot see the pair. A weak match can legitimately yield no card.
