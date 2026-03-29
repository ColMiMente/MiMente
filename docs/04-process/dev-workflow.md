# Development Setup

## Prerequisites

- Docker & Docker Compose installed
- Bun (for local API development)
- Python 3.10+ (for local worker development)
- Supabase project

## Environment Configuration

1. Copy the example environment file:
```bash
cp .env.example .env.dev
```

2. Fill in the required base variables (Per-User Notion keys are configured in the browser UI, NOT in the .env anymore):

```env
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-key
PUBLIC_SUPABASE_URL=https://your-project.supabase.co
PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# AI (Global system fallback)
GROQ_API_KEY=your-groq-api-key

# Worker Endpoint
WORKER_URL=http://worker-py:8000
```

## Running with Docker

### Production Mode
```bash
docker-compose up -d --build
```

### Development Mode (with hot-reload)
```bash
docker compose -f docker-compose.dev.yml --env-file .env.dev up --build -d
```

## Running Locally (Without Docker)

### API (Bun)
```bash
cd apps/api-bun
bun install
bun run dev
```

### Worker (Python)
```bash
cd apps/worker-py
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend (Astro)
```bash
cd apps/web
bun install
bun run dev
```

## Project Structure

```text
mi-cerebro/
├── docker-compose.yml      # Production services
├── docker-compose.dev.yml  # Development services (with hot-reload)
├── .env.dev                # Environment variables
├── apps/
│   ├── web/               # Astro frontend
│   │   └── src/
│   │       ├── views/     # FSD Modules (auth, jobs, etc)
│   │       ├── shared/    # UI elements & stores
│   │       └── pages/     # Routing components
│   ├── api-bun/           # ElysiaJS API
│   │   └── src/
│   │       ├── domain/       # Business entities
│   │       ├── application/   # Use cases
│   │       └── infrastructure/# External clients
│   └── worker-py/         # FastAPI worker
│       └── app/
│           └── services/      # 3-Layer Transcription services
└── docs/                 # System Guidelines
```
