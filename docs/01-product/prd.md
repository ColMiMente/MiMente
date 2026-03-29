# Product Requirements

## Overview

Mi Mente Online transforms video content into searchable, organized knowledge through automated transcription, summarization, and indexing.

## User Stories

### As a user, I want to:
1. **Ingest videos** by pasting a URL
2. **Get summaries** without watching the full video
3. **Search my knowledge** using natural language
4. **Organize content** by categories
5. **Access offline** through Notion

## Core Features

### 1. Video Processing
**Priority**: P0 (Must Have)

| Requirement | Description | Acceptance Criteria |
|-------------|-------------|---------------------|
| URL input | Accept YouTube URLs | Validates URL format |
| Transcription | Extract speech to text | >95% accuracy for clear audio |
| Summarization | Generate key points | 3-5 bullet points |
| Save to Notion | Create structured notes | Title, summary, tags, category |

### 2. Knowledge Retrieval
**Priority**: P0 (Must Have)

| Requirement | Description | Acceptance Criteria |
|-------------|-------------|---------------------|
| Semantic search | Query by meaning | Returns relevant results |
| Chat interface | Natural language questions | Context-aware answers |
| Source citations | Show which notes used | Links to Notion pages |

### 3. Organization
**Priority**: P1 (Should Have)

| Requirement | Description | Acceptance Criteria |
|-------------|-------------|---------------------|
| Categories | Hierarchical grouping | Support nested categories |
| Tags | Flexible labeling | Multiple tags per note |
| Job queue | Track processing status | States: pending/processing/ready/failed |

## Non-Functional Requirements

### Performance
- Transcription: <5 min for 30-min video
- Search latency: <3 seconds
- UI responsiveness: <100ms for interactions

### Reliability
- Transcription success rate: >90%
- System uptime: >99% (excluding YouTube downtime)
- Error recovery: Automatic retry with exponential backoff

### Security
- API keys stored in environment variables
- No credentials in code
- User data isolated per Supabase project

## Out of Scope

- Video playback
- Social features
- Mobile apps
- Team collaboration
- Content creation

## Future Considerations

- Multi-language support beyond Spanish/English
- Batch URL processing
- Podcast transcription
- Custom summarization prompts
- Export to other platforms
