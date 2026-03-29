# Settings View Flow

```mermaid
flowchart LR
    S[Settings View] --> A[AI Providers]
    S --> L[Language / Defaults]
    
    A --> G[Gemini Key]
    A --> Q[Groq Key]
    A --> C[Cerebras Key]
    C --> DB[(user_settings DB)]
    G --> DB
    Q --> DB
```
