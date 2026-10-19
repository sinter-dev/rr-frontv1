# Stage 1: Build
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy all files (.env is excluded by .dockerignore)
COPY . .

# NEXT_PUBLIC_* values are baked into the browser bundle at build time,
# so they must be passed in as build arguments (see docker-compose.yml).
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# Build the Next.js app
RUN npm run build

# Stage 2: Production
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Copy built assets from builder
# COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Copy public folder only if it exists
RUN mkdir -p ./public
COPY --from=builder /app/public* ./public/

EXPOSE 3000

CMD ["node", "server.js"]
