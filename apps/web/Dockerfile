FROM oven/bun:1 as base
WORKDIR /app

# 1. Copiar package.json y lockfile
COPY package.json bun.lock* ./

# 2. Instalar dependencias con Bun (producción)
RUN bun install --frozen-lockfile --production

# 3. Copiar resto del código fuente
COPY . .

# 4. Build args - Astro necesita PUBLIC_* en build time (import.meta.env)
ARG PUBLIC_SUPABASE_URL
ARG PUBLIC_SUPABASE_ANON_KEY
ENV PUBLIC_SUPABASE_URL=$PUBLIC_SUPABASE_URL
ENV PUBLIC_SUPABASE_ANON_KEY=$PUBLIC_SUPABASE_ANON_KEY

# 5. Construir para producción (genera /dist)
RUN bun run build

# 5.1 Asegurar favicon en ruta esperada por el servidor SSR
RUN mkdir -p dist/client && \
	cp -f public/favicon.svg dist/client/favicon.svg

# 6. Configurar entorno para producción
# Puerto 4321 para compatibilidad con Cloudflare Tunnel y acceso local
ENV HOST=0.0.0.0
ENV PORT=4321
ENV NODE_ENV=production
# API_INTERNAL_URL: donde el proxy de Astro redirige las peticiones /api/*
ENV API_INTERNAL_URL=http://api-bun:3000
EXPOSE 4321

# 7. Ejecutar el servidor standalone de Astro
CMD ["bun", "dist/server/entry.mjs"]

