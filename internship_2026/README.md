# MERN Learning Project

This project has a React/Vite frontend, an Express/Node.js backend, and MongoDB.
Docker Compose runs all three services for local development with source changes
available inside the containers.

## Requirements

- Docker Desktop with Docker Compose
- A `backend/.env` file containing the backend settings (at minimum, set
  `JWT_SECRET` for authentication; add provider keys if using AI or uploads)

The Compose stack supplies `MONGO_URI` for its MongoDB container. It does not
replace other settings in `backend/.env`.

## Start the project

Run these commands from the repository root:

```powershell
docker compose up --build
```

Open the frontend at <http://localhost:5173>. The backend is available at
<http://localhost:3000>, and MongoDB is published on port `27017`.

## Useful Docker commands

```powershell
# Run in the background
docker compose up --build -d

# Follow logs from all services
docker compose logs -f

# Follow logs for one service
docker compose logs -f backend

# Run the backend tests
docker compose exec backend npm test

# Stop containers, keeping the MongoDB data
docker compose down

# Stop containers and delete the MongoDB data volume
docker compose down -v
```

The frontend and backend source folders are mounted into their containers, so
code edits are picked up while the stack is running. The named `mongo_data`
volume keeps database data when you run `docker compose down`; use `down -v` only
when you want to delete that data.
