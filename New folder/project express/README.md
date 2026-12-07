# Pulse AI — PulseWorks AI Workspace

A React workspace with an Express API, MongoDB-backed tasks and files, and
Cloudinary file storage. Both `/api/tasks` and `/api/files` support CRUD operations.

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB running locally, or a MongoDB Atlas connection URI
- A Cloudinary account

## Configure MongoDB

Copy `.env.example` to `.env`, then set `MONGODB_URI` to your MongoDB connection
string. For MongoDB Atlas, use the URI from your Atlas cluster and keep it only
in `.env`; do not commit credentials.

The default example connects to a local MongoDB database named `pulse_ai`.

Add your Cloudinary cloud name, API key, and API secret to `.env` as
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
Keep these credentials server-side and out of source control. Uploaded files
are limited to 10 MB; Cloudinary stores the file and MongoDB stores its secure
URL, name, and metadata. The Files page supports listing, renaming, and deleting
uploaded files. Upload and delete requests require Cloudinary credentials;
task CRUD and file listing/renaming continue to work without them.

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

Express serves the production frontend and API. Set `PORT`, `MONGODB_URI`,
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`;
optionally set `MONGODB_DB`.

## Checks

```sh
npm run lint
npm run build
```
