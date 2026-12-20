# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN npm install -g pnpm@11.20.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM base AS prod-deps
RUN pnpm install --frozen-lockfile --prod

# No pnpm, sources or dev tools in the final image. It also runs the database
# migrations: see the `migrate` service in docker-compose.yml.
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json start-hosted.sh ./
USER node
EXPOSE 8080
CMD ["node", "dist/main.js"]
