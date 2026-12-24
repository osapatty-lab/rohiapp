FROM node:22-alpine

WORKDIR /app

COPY package.json ./
RUN node -e "const fs=require('fs'); const p=JSON.parse(fs.readFileSync('package.json','utf8')); if(p.dependencies&&p.dependencies.faithflow) delete p.dependencies.faithflow; fs.writeFileSync('package.json', JSON.stringify(p,null,2));" \
    && npm install --omit=dev

COPY src ./src

RUN mkdir -p uploads/avatars uploads/media backups

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:4000/api/health || exit 1

CMD ["node", "src/index.js"]
