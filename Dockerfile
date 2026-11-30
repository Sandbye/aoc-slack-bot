FROM node:24.22.1-slim
WORKDIR /app
COPY package.json ./
COPY src ./src
USER node
CMD ["node", "src/main.ts"]
