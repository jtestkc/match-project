FROM node:20-alpine AS base
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/backend/package.json packages/backend/

RUN npm install -w @beat-match/backend --omit=dev

COPY packages/backend/ packages/backend/

RUN mkdir -p uploads && chown -R node:node /app

EXPOSE 3000

USER node
CMD ["node", "packages/backend/server.js"]
