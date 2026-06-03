FROM node:20-alpine
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY src ./src
COPY .env.example ./.env
RUN npm run build
EXPOSE 8000
ENV NODE_ENV=production
CMD ["node", "dist/index.js"]