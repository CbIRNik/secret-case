FROM oven/bun:1.2.18 AS base
WORKDIR /app

FROM base AS deps
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
ENV PYTHON=/usr/bin/python3
COPY package.json bun.lock ./
COPY apps/admin/package.json ./apps/admin/package.json
RUN --mount=type=cache,target=/root/.bun bun install --frozen-lockfile --ignore-scripts

FROM deps AS dev
COPY . .
EXPOSE 3000
CMD ["bun", "run", "dev", "--host", "0.0.0.0", "--port", "3000"]

FROM deps AS build
COPY . .
ENV DATABASE_URL=postgresql://postgres:postgres@localhost:5432/secret_set?schema=public
RUN bun run postinstall && bun run prisma:generate && bun run build

FROM oven/bun:1.2.18-slim AS prod
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/bun.lock ./bun.lock
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/.output ./.output
RUN rm -rf ./.output/server/node_modules \
  && ln -s /app/node_modules ./.output/server/node_modules \
  && chown -R bun:bun /app
USER bun
EXPOSE 3000
CMD ["bun", ".output/server/index.mjs"]
