# Categories View Flow

```mermaid
flowchart TD
    V[Categories View] --> F[Fetch Categories]
    F --> |Supabase RLS| S[(Local Categories DB)]
    V --> L[List Categories Tree]
    V --> S2[Sync from Notion Action]
    S2 --> B[Backend API /index/trigger]
    B --> S
```
