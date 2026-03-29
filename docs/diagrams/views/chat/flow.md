# Chat View Flow

```mermaid
sequenceDiagram
  participant U as User
  participant V as Chat View
  participant A as API Orchestrator
  participant S as pgvector (Supabase)
  
  U->>V: Type message
  V->>A: POST /ask/stream (query)
  A->>S: Semantic Vector Search
  S-->>A: Relevant Vector Matches
  A->>A: Construct AI Prompt
  A-->>V: SSE Real-time Output
  V-->>U: UI Stream Update
```
