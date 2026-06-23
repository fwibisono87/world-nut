FROM oven/bun:1.3.11 AS base
WORKDIR /app

COPY package.json bun.lock tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN bun install --frozen-lockfile

COPY . .

FROM base AS api
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "cd apps/api && bun run db:migrate && bun run seed && bun src/index.ts"]

FROM base AS web-build
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN cd apps/web && bun run build

FROM nginx:1.27-alpine AS nginx
RUN apk add --no-cache apache2-utils
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html
COPY nginx/worldbuilder.conf.template /etc/nginx/worldbuilder.conf.template
COPY nginx/docker-entrypoint.d/40-worldbuilder-auth.sh /docker-entrypoint.d/40-worldbuilder-auth.sh
RUN chmod +x /docker-entrypoint.d/40-worldbuilder-auth.sh
EXPOSE 80
