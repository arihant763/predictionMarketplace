# Backend Dockerfile
FROM node:20-slim AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

# Create a non-root user
RUN groupadd --gid 1001 nodejs
RUN useradd --uid 1001 --gid nodejs --shell /bin/bash --create-home nodeuser

COPY --from=builder /app ./

# Ensure the database file has correct permissions if it exists locally
# Note: For production, consider using a managed DB or volume
RUN chown -R nodeuser:nodejs /app

USER nodeuser

EXPOSE 5000

ENV PORT=5000

CMD ["node", "src/index.js"]
