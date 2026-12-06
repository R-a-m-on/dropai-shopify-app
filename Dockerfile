FROM node:20-alpine
WORKDIR /app

# Install deps
COPY package.json package-lock.json* ./
RUN npm install

# Copy source
COPY . .

# Generate prisma client
RUN npx prisma generate

# Build frontend
RUN cd web && npm install && npm run build

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Run migrations then start
CMD ["sh", "-c", "npx prisma migrate deploy && node server/index.js"]
