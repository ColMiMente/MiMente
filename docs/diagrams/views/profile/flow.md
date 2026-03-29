# Profile View Flow

```mermaid
flowchart TD
  P[Profile View] --> I[User Info]
  P --> N[Notion Integration]
  P --> D[Danger Zone]
  
  N --> N1{Has Token?}
  N1 -- Yes --> N2[Disconnect Notion]
  N1 -- No --> N3[Input Integration Secret]
  N3 --> N4[Save to user_integrations]
  
  D --> D1[Delete Account / Cascade DB]
```
