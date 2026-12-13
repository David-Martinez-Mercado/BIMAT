FROM node:20-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Se hornean en el bundle estático en tiempo de build (CRA) — por eso deben ser la IP/dominio
# donde el backend será alcanzable DESDE EL NAVEGADOR de quien use la app, no "localhost"
# (eso apuntaría a la propia máquina del usuario, no al servidor).
ARG REACT_APP_GRAPHQL_URL=/graphql
ARG REACT_APP_REST_API_URL=/api
ENV REACT_APP_GRAPHQL_URL=$REACT_APP_GRAPHQL_URL
ENV REACT_APP_REST_API_URL=$REACT_APP_REST_API_URL

RUN npm run build

# ---

FROM nginx:1.27-alpine

COPY --from=builder /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
