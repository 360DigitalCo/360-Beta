# Jina embedding backfill

This Neon Function uses one Jina Embeddings v3 `retrieval.passage` request for up to 32 indexed pages per scheduled invocation. It stores 512-dimensional vectors tagged as `jina-v3` and skips pages that already have a valid Jina vector.

The schedule is one batch per minute. The Jina API key is supplied only through the Neon Function secret `JINA_KEY`.
