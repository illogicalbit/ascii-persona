FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY app/package*.json ./app/
COPY packages/core/package*.json ./packages/core/
COPY server/package*.json ./server/
RUN npm ci
COPY . .
RUN npm run build --workspace=app

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/server ./server
COPY --from=builder /app/app/dist ./app/dist
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 3001
CMD ["npx", "tsx", "server/index.ts"]
