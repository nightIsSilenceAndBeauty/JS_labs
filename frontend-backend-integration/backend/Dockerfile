FROM node:lts-alpine

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server.js schema.sql ./

USER node
CMD ["node", "server.js"]
