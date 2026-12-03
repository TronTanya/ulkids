# Ulybka web — Vite build served by nginx; /api is proxied to the backend.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL=/api
ARG VITE_2GIS_MAP_KEY=
ARG VITE_2GIS_STYLE_ID=
ENV VITE_API_URL=$VITE_API_URL \
    VITE_2GIS_MAP_KEY=$VITE_2GIS_MAP_KEY \
    VITE_2GIS_STYLE_ID=$VITE_2GIS_STYLE_ID
RUN npx vite build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
