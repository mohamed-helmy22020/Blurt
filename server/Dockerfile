# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml* ./
RUN corepack enable && corepack prepare pnpm@10.34.9 --activate
RUN pnpm install --frozen-lockfile || pnpm install
COPY . .
RUN pnpm build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S blurt && adduser -S blurt -G blurt
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./
RUN corepack enable && corepack prepare pnpm@10.34.9 --activate && pnpm install --prod --frozen-lockfile || pnpm install --prod
USER blurt
EXPOSE 3000
CMD ["node", "dist/index.js"]
