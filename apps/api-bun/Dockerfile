# Usamos la imagen oficial de Bun
FROM oven/bun:1

WORKDIR /app

RUN apt-get update \
	&& apt-get install -y --no-install-recommends ca-certificates \
	&& rm -rf /var/lib/apt/lists/*

# 1. Copiar package.json e instalar dependencias
COPY package.json .
# COPY bun.lockb . # Comentado hasta que se genere
RUN bun install

# 2. Copiar código fuente
COPY . .

# 3. Exponer el puerto
EXPOSE 3000

# 4. Comando de inicio
CMD ["bun", "src/index.ts"]
