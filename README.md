<div align="center">
  <h1>🧠 Mi Mente Online</h1>
  <p><b>End the limits of your short-term memory</b></p>
  <p>Store every video you want to recall and access its information quickly, easily, and permanently.</p>

  <p>
    <i><a href="README.es.md">Lee esto en Español</a></i>
  </p>
  <p>
    <a href="#-what-is-mi-mente-online">Overview</a> • 
    <a href="#-features">Features</a> • 
    <a href="#-tech-stack">Tech Stack</a> • 
    <a href="#-getting-started">Installation</a> • 
    <a href="#-obtaining-required-keys">API Keys Guide</a>
  </p>
</div>

---

## 💡 What is Mi Mente Online?

Mi Mente Online was built with a single core goal: **to eliminate the barrier of your short-term memory**. It is an open-source, multi-user system that lets you store any YouTube video you want to remember, transforming it into structured, actionable notes directly inside your **Notion** workspace. 

By bypassing the limits of human memory, you can simply feed URLs into the system. It downloads the context, generates high-quality transcripts using fallback layers (including local Whisper), summarizes the content using your preferred LLM (Groq, Gemini, or Cerebras), and saves everything. Finally, you get **quick and easy access** to all this information by chatting with your knowledge base using advanced Semantic Search (RAG).

## ✨ Features

- **📥 Universal Ingestion**: Extracts audio and subtitles from YouTube without bloat.
- **🔐 Multi-User Ready**: Fully isolated RLS architectures. Every user connects their own Notion workspaces and local AI model tokens.
- **📝 Public Self-Registration**: New users can create an account directly from the login screen and start onboarding immediately.
- **👤 Guest Mode Access**: Login includes a one-click guest mode that enters with a fixed demo account for quick exploration.
- **🗣️ Stable Transcription**: 3-layer resilient pipeline (`youtube_transcript_api` → `yt-dlp` → local `faster-whisper`), maximizing speed and minimizing costs.
- **🤖 Bring Your Own AI**: Connect your preferred LLM provider dynamically in your profile.
- **🧠 Semantic Search**: Supabase `pgvector` (HNSW) indexing empowers you to ask complex questions like *"What did I watch last month about React Architecture?"*
- **⚡ Fluid UX**: Built natively on Astro's Feature-Sliced Design (FSD) with ViewTransitions for a seamless SPA-like feel without dropping SSR.

---

## 🛠️ Tech Stack

Mi Mente Online is built strictly as a high-performance distributed microservices architecture:

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | [Astro 5](https://astro.build) + Solid/React | UI, Sub-view state management, and Server-Side Rendering |
| **API Orchestrator** | [Bun](https://bun.sh) + [ElysiaJS](https://elysiajs.com/) | High-speed API Gateway and Clean Architecture business logic |
| **AI Worker** | Python 3.10 + [FastAPI](https://fastapi.tiangolo.com/) | Heavy media extraction and ML-based local transcription |
| **Database** | [Supabase](https://supabase.com/) (PostgreSQL) | Vector embeddings, Auth, and Multi-user Data states |
| **Memory** | [Notion API](https://developers.notion.com/) | Structured destination matrix for the Second Brain |

---

## 🚀 Getting Started

Deploying Mi Mente Online on your machine is straightforward. The entire stack orchestrates safely via Docker.

### 1. Prerequisites
- [Docker](https://www.docker.com/) & Docker Compose installed.
- A free [Supabase](https://supabase.com/) project.
- A [Notion](https://notion.so) account.

### 2. Prepare Environment
Clone the repository and set up your base environment variables:
```bash
git clone https://github.com/your-username/mi-mente-online.git
cd mi-mente-online
cp .env.example .env.dev
```

> **Note:** You only need to configure the core Supabase keys and system endpoints in `.env.dev`. Personal configurations (like Notion integrations and Gemini APIs) are established securely per user inside the Web Interface!

### 3. Start the Stack (Dev Mode)
```bash
docker compose -f docker-compose.dev.yml --env-file .env.dev up --build -d
```
Visit the application at `http://localhost:4322`.

---

## 🔑 Obtaining Required Keys

To fully utilize Mi Mente Online within your User Profile UI, you will need to link your external services. Here is where you get those keys securely:

- **Notion Integration Secret**: Create an internal integration at [Notion Developers](https://www.notion.so/my-integrations). *Remember to invite your target Notion Database to this integration via the share menu!*
- **Gemini API Key**: For heavily capable context generation, obtain it at [Google AI Studio](https://aistudio.google.com/app/apikey).

---


