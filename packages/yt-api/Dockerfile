FROM node:20-alpine AS base
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/yt-api/package.json packages/yt-api/

RUN npm install -w @beat-match/yt-api

COPY packages/yt-api/ packages/yt-api/

EXPOSE 3002

USER node
CMD ["node", "packages/yt-api/server.js"]