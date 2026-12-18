FROM node:24-alpine

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY index.ts server.ts schema.sql ./
COPY public/ public/

USER node
CMD ["node", "server.ts"]
