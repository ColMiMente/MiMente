# 🧠 Mi Mente Online Monorepo - Root Agent Protocol

> **PURPOSE:** This file is intentionally minimalist to prevent context saturation. It acts strictly as a high-level router. Do not place specific technical implementation details or history logs here. 

## 🧭 Monorepo Navigation (Routing)
Mi Mente Online is a microservices architecture. When executing tasks on a specific system layer, you **MUST** read the corresponding `AGENTS.md` file within that app for deep technical conventions:

- 🎨 **Frontend (Astro/React)**: `apps/web/AGENTS.md` 
- ⚡ **API Orchestrator (Bun)**: `apps/api-bun/AGENTS.md`
- 🤖 **AI/Media Worker (Python)**: `apps/worker-py/AGENTS.md`

## 📚 Documentation Discovery
If you require project context, architectures, workflows, or definitions, **DO NOT GUESS**.
1. Use the Lead Doc Discovery Agent: `@[c:\Users\cuadr\Desktop\mi_cerebro\.opencode\agents\doc-finder.md]`
2. Consult the primary systemic source of truth: `docs/00-context/blueprint.md`
3. Check the recent feature decisions: `docs/03-logs/decisions-log.md`

## 🛠️ Global Skills Routing
Load these skills only when operating on globally scoped infrastructures or making extensive documentation changes:
- `@[c:\Users\cuadr\Desktop\mi_cerebro\.agents\skills\documentation-writer\SKILL.md]` (Diátaxis philosophy implementation)
- `@[c:\Users\cuadr\Desktop\mi_cerebro\.agents\skills\docs-builder\SKILL.md]` (5-Tier structure maintenance)
- `@[c:\Users\cuadr\Desktop\mi_cerebro\.agents\skills\docker-expert\SKILL.md]` (Docker orchestration)

## 🐳 Basic Commands
- Deploy full stack: `docker-compose up -d --build`
- See logs stream: `docker-compose logs -f`
