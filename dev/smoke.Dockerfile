FROM mcr.microsoft.com/playwright:v1.59.1-noble
WORKDIR /smoke
RUN npm install --no-audit --no-fund --save-exact playwright@1.59.1
COPY smoke.mjs .
CMD ["node", "smoke.mjs"]
