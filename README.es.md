<div align="center">
  <h1>🧠 Mi Mente Online</h1>
  <p><b>Pon fin a las limitaciones de tu memoria a corto plazo</b></p>
  <p>Almacena todo el contenido que desees recordar y accede a su información de forma rápida, sencilla y permanente.</p>

  <p>
    <i><a href="README.md">Read this in English</a></i>
  </p>
  <p>
    <a href="#-qué-es-mi-mente-online">Resumen</a> • 
    <a href="#-características">Características</a> • 
    <a href="#-tech-stack">Stack Tecnológico</a> • 
    <a href="#-guía-de-inicio">Instalación</a> • 
    <a href="#-obtención-de-claves">Guía de API Keys</a>
  </p>
</div>

---

## 💡 ¿Qué es Mi Mente Online?

Mi Mente Online nace con un objetivo claro: **eliminar la barrera de tu memoria a corto plazo**. Es un sistema open-source y multiusuario que te permite almacenar de forma permanente cualquier video de YouTube que quieras recordar, transformandolo en notas accionables directamente en tu espacio de trabajo de **Notion**.

Ahora la limitación para recordar cosas se acaba. Simplemente ingresa URLs y el sistema descargará el contexto, generará transcripciones usando capas de respaldo (incluyendo Whisper local), resumirá el contenido usando tu LLM preferido y lo guardará todo automáticamente. Finalmente, tendrás **acceso rápido y sencillo** a toda tu información conversando con ella mediante Búsqueda Semántica avanzada (RAG).

## ✨ Características

- **📥 Ingesta Universal**: Extrae audio y subtitulos de YouTube de forma eficiente.
- **🔐 Multiusuario Real**: Arquitectura aislada por RLS. Cada usuario conecta de forma segura sus propios espacios de trabajo de Notion y tokens locales de IA.
- **🗣️ Transcripción Estable**: Pipeline resiliente de 3 capas (`youtube_transcript_api` → `yt-dlp` → `faster-whisper` local), maximizando la velocidad y minimizando costos.
- **🤖 Trae tu propia IA**: Conecta tu proveedor de LLM favorito dinámicamente desde el menú configuración de tu perfil.
- **🧠 Búsqueda Semántica**: La indexación `pgvector` (HNSW) en Supabase te permite hacer preguntas complejas como *"¿Qué vi el mes pasado sobre Arquitectura de React?"*
- **⚡ UX Fluida**: Construido nativamente con el enfoque *Feature-Sliced Design (FSD)* de Astro y *ViewTransitions* para una experiencia perfecta estilo SPA sin perder el renderizado en servidor (SSR).

---

## 🛠️ Stack Tecnológico

Mi Mente Online está construido bajo una robusta arquitectura de microservicios distribuidos de alto rendimiento:

| Componente | Tecnología | Propósito |
| :--- | :--- | :--- |
| **Frontend** | [Astro 5](https://astro.build) + Solid/React | UI interactiva, gestión de vistas FSD y SSR |
| **Orquestador API** | [Bun](https://bun.sh) + [ElysiaJS](https://elysiajs.com/) | API Gateway veloz de tipo Clean Architecture |
| **Worker de IA** | Python 3.10 + [FastAPI](https://fastapi.tiangolo.com/) | Extracción de medios pesados y transcripción ML |
| **Base de Datos** | [Supabase](https://supabase.com/) (PostgreSQL) | Embeddings, Autenticación y aislamiento multiusuario |
| **Memoria (Cerebro)** | [Notion API](https://developers.notion.com/) | Estructura de almacenamiento final del Segundo Cerebro |

---

## 🚀 Guía de Inicio

Desplegar Mi Mente Online es muy sencillo. Todo el stack funciona orquestado y de manera local mediante Docker.

### 1. Prerrequisitos
- [Docker](https://www.docker.com/) y Docker Compose instalados.
- Un proyecto gratuito de [Supabase](https://supabase.com/).
- Una cuenta en [Notion](https://notion.so).

### 2. Preparar el Entorno
Clona el repositorio y configura tus variables de entorno locales base:
```bash
git clone https://github.com/tu-usuario/mi-mente-online.git
cd mi-mente-online
cp .env.example .env.dev
```

> **Nota importante:** En `.env.dev` solo configurarás las claves core de tu Base de Datos en Supabase y los puertos locales. ¡Tus datos privados como el token de Notion y la API de Gemini se cargan encriptadas de forma individual y segura directamente desde el panel web logueado (interfaz de perfil)!

### 3. Iniciar el Stack (Modo Desarrollo)
```bash
docker compose -f docker-compose.dev.yml --env-file .env.dev up --build -d
```
Visita la aplicación en `http://localhost:4322`.

---

## 🔑 Obtención de Claves

No te preocupes si no tienes experiencia configurando claves maestras. Así consigues lo que requieres para integrar Mi Mente Online al panel de configuración visual:

- **Secreto de Integración de Notion**: Crea una integración "Interna" gratuita en [Notion Developers](https://www.notion.so/my-integrations). *Dentro de Notion, ve a los ajustes de esquina de tu Base de Datos destino e invita explícitamente a la integración que acabas de crear!*
- **Gemini API Key**: Para darte respuestas con contexto ultra extendido como inteligencia primaria, genera tu llave gratuita desde [Google AI Studio](https://aistudio.google.com/app/apikey).
