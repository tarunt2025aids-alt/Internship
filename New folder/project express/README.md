# Pulse AI — PulseWorks AI Workspace

A React workspace with an Express API and MongoDB-backed task storage. The API
supports GET, POST, PUT, and DELETE operations for tasks.

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB running locally, or a MongoDB Atlas connection URI

## Configure MongoDB

Copy `.env.example` to `.env`, then set `MONGODB_URI` to your MongoDB connection
string. For MongoDB Atlas, use the URI from your Atlas cluster and keep it only
in `.env`; do not commit credentials.

The default example connects to a local MongoDB database named `pulse_ai`.

## Run locally

```sh
npm install
npm run dev
```

The development command starts the Express API on port 3001 and Vite on its
development port. Vite proxies `/api` requests to Express. MongoDB must be
available before the API starts.

## Production

```sh
npm run build
npm start
```

Express serves the production frontend and API. Set `PORT`, `MONGODB_URI`, and
optionally `MONGODB_DB` in the server environment.

## Checks

```sh
npm run lint
npm run build
```
