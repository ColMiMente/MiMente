# Indexing View Flow

```mermaid
flowchart TD
    I[Indexing View] --> URL[Ingest new URL]
    URL --> O[Backend Orchestrator]
    I --> sync[Sync Knowledge Base]
    sync --> Notion[Read Notion]
    Notion --> Vec[Generate Embeddings]
```
