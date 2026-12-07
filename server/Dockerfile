# Stage 1: Install production dependencies
FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# Stage 2: Minimal non-root runtime
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup -S lifeos && adduser -S lifeos -G lifeos
COPY --from=deps /app/node_modules ./node_modules
COPY package*.json index.js ./
COPY src ./src

RUN chown -R lifeos:lifeos /app
USER lifeos

EXPOSE 5000
CMD ["npm", "start"]

