# The scanning service's own image. No build stage: it has no React to compile.
FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY api/ScanDocument ./api/ScanDocument
# Scanning borrows code from chat, so a change there means rebuilding this image too.
COPY api/ChatBot ./api/ChatBot
COPY src/data ./src/data
COPY src/services ./src/services
COPY docker/http.mjs docker/scan-server.mjs ./docker/
USER node
EXPOSE 3010
CMD ["node", "docker/scan-server.mjs"]
