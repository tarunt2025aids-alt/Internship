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

## Authentication and roles

Registration and login create a seven-day JWT in an HttpOnly, SameSite cookie.
Set `AUTH_JWT_SECRET` to a private random value of at least 32 bytes. Passwords
are hashed before storage. Authenticated members and admins share workspace
tasks and files; admins can view registered users and change member/admin roles
in Settings. The API checks roles server-side and rejects state-changing
requests from untrusted origins.

New accounts are members by default. To bootstrap the first admin, configure
`ADMIN_EMAILS` with the allowed email address(es) and set a private
`ADMIN_BOOTSTRAP_TOKEN` of at least 32 bytes. The matching allowlisted address
must enter that token during registration. It can only be used once; after
setup, admins can manage roles in the app. Do not expose these values to the
frontend or commit them. In production, set `APP_ORIGIN` to the exact frontend
origin and run with `NODE_ENV=production` so the auth cookie is Secure.

## Live activity and workspace chat

The Activity & chat page provides a shared live feed for task, file, and member
changes alongside a workspace-wide chat. Socket.IO connections are authenticated
with the existing HttpOnly JWT cookie and revalidated against the stored session
version. Chat messages and activity events persist in MongoDB; the page initially
loads the 50 newest records and receives new updates live. Messages are limited
to 2,000 characters and 30 per connected socket per minute. The Activity
navigation badge counts new updates while that page is closed and clears when
opened. In multi-instance deployments, configure Socket.IO's shared adapter and
sticky sessions so live events reach every connected client.

## AI task summarizer

Set `OPENAI_API_KEY` on the server to enable the task brief summarizer.
`OPENAI_MODEL` is optional and defaults to `gpt-4o-mini`. The authenticated
`POST /api/ai/summarize` proxy accepts task text up to 3,000 characters, sends
it to the OpenAI Responses API without storing the response, and returns a
concise summary. Each signed-in user is limited to 10 requests per 15 minutes.
The API key is never sent to the browser. The rate limit uses the server's
in-memory store, so deployments with multiple API instances should configure a
shared rate-limit store before scaling out.

## Run locally

```sh
npm install
npm run dev
```

The development command starts the Express API on port 3001 and Vite on its
development port. Vite proxies `/api` and `/socket.io` to Express. Configure
`MONGODB_URI` and `AUTH_JWT_SECRET` before starting; MongoDB must be available.
Add `OPENAI_API_KEY` to enable summaries.

## Production

```sh
npm run build
npm start
```

Express serves the production frontend and API. Set `PORT`, `MONGODB_URI`,
`AUTH_JWT_SECRET`, `APP_ORIGIN`, and `NODE_ENV=production`; optionally set
`MONGODB_DB`, `OPENAI_API_KEY`, `OPENAI_MODEL`, and Cloudinary credentials.

## Checks

```sh
npm run lint
npm run build
```
