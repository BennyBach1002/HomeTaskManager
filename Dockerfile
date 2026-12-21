# syntax=docker/dockerfile:1
# Practice setup. The live app still deploys through Vercel, which ignores these files.

# Stage 1: build the React app. This stage is thrown away afterwards.
FROM node:24-alpine AS build
WORKDIR /app
# Dependencies first: Docker reuses this layer until package*.json changes.
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Vite needs the VITE_* values while building. A secret mount lends .env to this one step
# without saving it in the image.
RUN --mount=type=secret,id=env,target=/app/.env npm run build

# Stage 2: the image that runs. No node_modules: the server and the APIs only use Node itself.
FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY --from=build /app/dist ./dist
COPY api ./api
COPY IoT ./IoT
# The API code shares a few constant lists with the React app.
COPY src/data ./src/data
COPY src/services ./src/services
COPY docker ./docker
USER node
EXPOSE 3010
CMD ["node", "docker/server.mjs"]
