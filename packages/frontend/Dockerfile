FROM node:20-alpine AS builder
WORKDIR /app

ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

COPY package.json package-lock.json ./
COPY packages/frontend/package.json packages/frontend/

RUN npm install -w @beat-match/frontend

COPY packages/frontend/ packages/frontend/

RUN npm run -w @beat-match/frontend build

FROM node:20-alpine
WORKDIR /app

ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

COPY --from=builder /app/packages/frontend/.next packages/frontend/.next
COPY --from=builder /app/packages/frontend/public packages/frontend/public
COPY --from=builder /app/packages/frontend/package.json packages/frontend/
COPY --from=builder /app/packages/frontend/next.config.js packages/frontend/
COPY --from=builder /app/packages/frontend/node_modules packages/frontend/node_modules
COPY package.json .

EXPOSE 3000

CMD ["node_modules/.bin/next", "start", "packages/frontend"]
