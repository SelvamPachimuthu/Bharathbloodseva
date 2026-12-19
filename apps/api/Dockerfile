# Reference image for the RaktaSetu API + BullMQ worker.
# Build from the repository root:
#   docker build -f apps/api/Dockerfile -t raktasetu-api .
FROM node:20-alpine AS build
WORKDIR /repo
COPY . .
RUN npm install
RUN npx prisma generate --schema packages/database/prisma/schema.prisma
RUN npm run build --workspace @raktasetu/shared && npm run build --workspace @raktasetu/api

FROM node:20-alpine
WORKDIR /repo
ENV NODE_ENV=production
COPY --from=build /repo/package.json /repo/package-lock.json* ./
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/packages/shared ./packages/shared
COPY --from=build /repo/packages/database ./packages/database
COPY --from=build /repo/apps/api ./apps/api
EXPOSE 4000
CMD ["node", "apps/api/dist/main.js"]
