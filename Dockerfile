# Build dell'app Angular (con i test: se falliscono, l'immagine non nasce), poi nginx che la serve e
# inoltra /api e /ws al backend di sysadmin-shock.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx ng test --watch=false && npx ng build

FROM nginx:stable-alpine
# Dove ascolta il backend: di default la porta 8000 del PC, come la pubblica il compose di sysadmin-shock.
ENV BACKEND_URL=http://host.docker.internal:8000
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/sysadmin-shock-web/browser /usr/share/nginx/html
