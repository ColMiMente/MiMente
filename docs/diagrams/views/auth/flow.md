# Auth View Flow

```mermaid
flowchart TD
  A[User Entry] --> B{Has JWT Token?}
  B -- Yes --> C[Access Protected Layout]
  B -- No --> D[View Login/Register]
  D --> E{Auth Action}
  E --> |Email Login| F[Submit Credentials to Supabase Auth]
  E --> |Register| G[POST /auth/register then Sign In]
  E --> |Guest Mode| H[POST /auth/guest/ensure then Sign In]
  F --> |Success| I[Store Token in API Interceptors]
  G --> |Success| I
  H --> |Success| I
  F --> |Error| J[Display Invalid State]
  G --> |Error| J
  H --> |Error| J
  I --> C
```
