FROM node:20-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --loglevel warn --no-audit --no-fund

FROM base AS builder

# ============== jun add ================
ARG MONGODB_URI
ARG JWT_SECRET
ARG NEXT_PUBLIC_APP_URL
ARG INVITE_TOKEN_EXPIRES_HOURS
ARG MAIL_API_URL
ARG MAIL_API_MODULE

ENV MONGODB_URI=$MONGODB_URI
ENV JWT_SECRET=$JWT_SECRET
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV MAIL_API_URL=$MAIL_API_URL
ENV MAIL_API_MODULE=$MAIL_API_MODULE
ENV INVITE_TOKEN_EXPIRES_HOURS=$INVITE_TOKEN_EXPIRES_HOURS
ENV MAIL_API_URL=$MAIL_API_URL
ENV MAIL_API_MODULE=$MAIL_API_MODULE

# ================================================================================

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN mkdir -p /app/public/image/profile

COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/app ./app
COPY --from=builder /app/lib ./lib
COPY --from=builder /app/models ./models
COPY --from=builder /app/utils ./utils
COPY --from=builder /app/server.js ./server.js
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.mjs ./next.config.mjs

EXPOSE 3000
CMD ["node", "server.js"]
