# Reference image for the RaktaSetu Next.js web app.
# Build from the repository root:
#   docker build -f apps/web/Dockerfile -t raktasetu-web .
FROM node:20-alpine AS build
WORKDIR /repo
ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
COPY . .
RUN npm install
RUN npm run build --workspace @raktasetu/shared && npm run build --workspace @raktasetu/web

FROM node:20-alpine
WORKDIR /repo
ENV NODE_ENV=production
COPY --from=build /repo/package.json /repo/package-lock.json* ./
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/packages/shared ./packages/shared
COPY --from=build /repo/apps/web ./apps/web
EXPOSE 3000
CMD ["npm", "run", "start", "--workspace", "@raktasetu/web"]
