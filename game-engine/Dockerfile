# The game image: the built game on nginx, which also forwards /hubs/ to the server (deploy/nginx.conf).
#   docker build --build-arg BUILD_ID=<short sha> --build-arg DEV_AIDS=<true|false> game-engine
# Without BUILD_ID the game reports "dev"; DEV_AIDS=true keeps the dev aids in (a debug build by hand; CI builds production images without it).

FROM node:22.23-bookworm-slim AS build
WORKDIR /game
ARG BUILD_ID
ARG DEV_AIDS=false
ENV BUILD_ID=${BUILD_ID} DEV_AIDS=${DEV_AIDS}
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.30-alpine AS runtime
COPY --from=build /game/dist /usr/share/nginx/html
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
