### STAGE 1: Build ###

# Debian-based image (glibc): avoids the SIGSEGV seen with node:22-alpine (musl) on the GitLab runner
FROM node:22-slim AS builder

ENV NG_CLI_ANALYTICS=false \
    NG_BUILD_MAX_WORKERS=2 \
    NODE_OPTIONS="--max-old-space-size=3072"

WORKDIR /ng-app

## Install dependencies in a separate layer so they are cached until package*.json changes
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund

## Build the angular app in production mode and store the artifacts in the dist folder
COPY . .
RUN npx ng build --configuration production --output-hashing=all

### STAGE 2: Setup ###

FROM nginx:1.27-alpine

## nginx config: template completed at startup with the backend and SSO origins (Content-Security-Policy)
COPY nginx/default.conf.template /etc/nginx/default.conf.template
RUN rm -f /etc/nginx/conf.d/default.conf

## Remove default nginx website
RUN rm -rf /usr/share/nginx/html/*

## From 'builder' stage copy over the artifacts in dist folder to default nginx public folder
COPY --from=builder /ng-app/dist /usr/share/nginx/html

# When the container starts, replace the env.js with values from environment variables
# and complete the nginx config with the origins (scheme://host[:port]) of API_URL and OIDC_AUTHORITY
CMD ["/bin/sh",  "-c",  "envsubst < /usr/share/nginx/html/assets/env.template.js > /usr/share/nginx/html/assets/env.js && export API_ORIGIN=$(echo \"$API_URL\" | sed -E 's#^(https?://[^/]+).*#\\1#') OIDC_ORIGIN=$(echo \"$OIDC_AUTHORITY\" | sed -E 's#^(https?://[^/]+).*#\\1#') && envsubst '$API_ORIGIN $OIDC_ORIGIN' < /etc/nginx/default.conf.template > /etc/nginx/conf.d/default.conf && exec nginx -g 'daemon off;'"]