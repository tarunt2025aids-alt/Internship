# Pulse AI — PulseWorks AI Demo

A browser-only workspace demo. Sign in with any valid email address and any
non-empty password; credentials are not sent to a server or saved by the app.

Tasks are stored in browser local storage and sync across tabs using the exact
same address (including hostname and port), even when each tab uses a different
email. They remain after refresh and sign-out. Activity and chat are in-memory
demo data; files are previewed locally and are not uploaded. No login
credentials are stored.

## Run the demo

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. MongoDB, Cloudinary, and API configuration
are not required for the browser demo.

For a production preview:

```sh
npm run build
npm start
```

## Optional API and document Q&A

The Express API in `server/` provides account authentication and document
processing. Start MongoDB, copy `.env.example` to `.env`, configure
`MONGODB_URI`, `AUTH_JWT_SECRET` (at least 32 bytes), and `APP_ORIGIN` as
needed, then run `npm run dev:api`. In another terminal, run `npm run dev`.

The browser-only demo sign-in remains unchanged. Open **Documents & Q&A** in
the app and create or sign in to a separate backend account. To enable document
processing, configure `OPENAI_API_KEY`, `PINECONE_API_KEY`, and
`PINECONE_INDEX_HOST` in the server `.env`. Create a Pinecone index with 1536
dimensions and cosine distance for the default `text-embedding-3-small` model.
Provider credentials stay on the server and must never be added to client
environment variables.

Documents accepts PDF, TXT, and Markdown files up to 10 MB. PDFs must contain
selectable text; scanned PDFs need OCR before upload. The app extracts text,
stores private per-user vectors in Pinecone, and uses OpenAI to answer
questions with source excerpts. Uploaded text is sent to the configured
OpenAI and Pinecone services. Deleting a document removes its vectors.

## Checks

```sh
npm test
npm run lint
npm run build
npm audit
```

The Jest API tests use an isolated in-memory MongoDB client mock and exercise
authentication, task CRUD, file access, and admin user routes.
