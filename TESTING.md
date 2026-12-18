# Testing Guide

## Backend Tests (`server/`)
Uses Node.js built-in `node:test` runner with `tsx`:
```bash
cd server
npm test
npm run typecheck
npm run build
```

## Frontend Checks (`client/`)
```bash
cd client
npm run lint
npm run build
```
