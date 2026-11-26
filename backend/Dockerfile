FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
COPY scripts ./scripts
ENV NODE_ENV=production PORT=4000
EXPOSE 4000
USER node
CMD ["node", "src/server.js"]
