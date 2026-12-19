FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .
USER node
EXPOSE 4000

# Create tables, then start the server
CMD ["sh", "-c", "node src/db/init.js && node src/server.js"]