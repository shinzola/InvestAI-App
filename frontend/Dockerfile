# Build do frontend
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_OPERATOR_NAME=""
ARG VITE_OPERATOR_DOCUMENT=""
ARG VITE_OPERATOR_ADDRESS=""
ARG VITE_PRIVACY_CONTACT=""
RUN npm run build

# Servidor estático + proxy da API
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
