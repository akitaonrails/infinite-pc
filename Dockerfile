FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src/ src/
COPY public/assets/ public/assets/
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
USER root
# The upstream image pins these unused modules to its bundled Nginx version.
# Use Alpine's patched Nginx package without the optional modules.
RUN apk del --no-cache nginx-module-geoip nginx-module-image-filter nginx-module-njs nginx-module-xslt \
    && apk add --no-cache --upgrade 'nginx>=1.30.7-r0' \
    && apk upgrade --no-cache
USER 101
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 scripts/configure-assets.sh /usr/local/bin/configure-assets.sh
COPY --chmod=755 deploy/configure-container.sh /docker-entrypoint.d/40-infinite-pc-config.sh
COPY --from=build /app/dist/ /usr/share/nginx/html/
COPY --from=build /app/node_modules/v86/LICENSE /usr/share/nginx/html/licenses/v86.txt
COPY src/vendor/v86/LICENSE /usr/share/nginx/html/licenses/v86-fake-network.txt
