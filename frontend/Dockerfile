# Stage 1: Build React production bundle
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json ./
RUN node -e "const fs=require('fs'); const p=JSON.parse(fs.readFileSync('package.json','utf8')); if(p.dependencies&&p.dependencies.faithflow) delete p.dependencies.faithflow; fs.writeFileSync('package.json', JSON.stringify(p,null,2));" \
    && npm install

COPY . .
RUN npm run build

# Stage 2: Serve static bundle & reverse proxy API/WebSockets with Nginx
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
