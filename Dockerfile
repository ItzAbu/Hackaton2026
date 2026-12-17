# Immagine unica: compila il sito (web/) e avvia il server (server/) che serve sito e API.
FROM node:24-slim
# Prisma richiede openssl
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY web/package.json web/package-lock.json web/
RUN cd web && npm ci
COPY server/package.json server/package-lock.json server/
RUN cd server && npm ci

COPY web web
COPY server server
RUN cd web && npm run build && cd ../server && npx prisma generate

ENV NODE_ENV=production \
    WEB_DIST=/app/web/dist \
    PORT=3000
EXPOSE 3000
# Niente root: l'app gira come utente node; /data è il volume del database
RUN mkdir -p /data && chown -R node:node /app /data
USER node
WORKDIR /app/server
CMD ["sh", "start.sh"]
