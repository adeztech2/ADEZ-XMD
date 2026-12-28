FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates python3 make g++ ffmpeg curl chromium && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
RUN npm install --omit=dev
ENV PORT=3000
EXPOSE 3000
CMD ["npm", "start"]
