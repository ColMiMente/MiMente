# Jobs View Flow

```mermaid
flowchart LR
    A[Jobs View] --> B[Job List]
    A --> C[Job Editor]
    B --> D[Process URL Queue]
    
    C --> E[Copy Transcript]
    C --> F{Draft Editor}
    F --> G[Edit Summary]
    F --> H[Apply AI Suggested Tags]
    F --> I[AI Resummarize Instruction]
    I --> J[Dynamic API via Backend]
    
    F --> K[Save to Notion API]
```
