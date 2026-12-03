# backend-server

The multiplayer web server for Warriors and Cavalry: .NET 10, ASP.NET Core with SignalR, Postgres, orchestrated by
Aspire. Rules and layout: `AGENTS.md`. Design: `../docs/superpowers/specs/2026-12-03-backend-server-scaffold-design.md`.

## Run everything locally

Needs the .NET 10 SDK, Docker running, and `npm install` done once in `../game-engine/`.

```
dotnet run --project src/WarriorsAndCavalry.AppHost
```

This starts Postgres (with pgAdmin), runs the migrations, starts the server and the game, and opens the Aspire
dashboard. The game is on http://localhost:5180, and its `/hubs` requests reach the server through the Vite proxy.

If something else already listens on port 5180 (for example `npm run dev` started by hand), the `game` resource fails
on the dashboard; stop the other dev server first.

## Test

```
dotnet build
dotnet test
```

Docker must be running.

## Docker Compose

```
aspire publish -o artifacts/compose
```

This writes `artifacts/compose/docker-compose.yaml` and `.env` (git-ignored). The services are `postgres`, `migrate`
(runs once), `server`, `game` (a static site that forwards `/hubs` to the server, published on port 5180) and an Aspire
dashboard. Fill in `.env` (the Postgres password, the image names, `SERVER_PORT=8080`), then build the images and start
the system:

```
dotnet publish src/WarriorsAndCavalry.Server -c Release -t:PublishContainer -p:ContainerRepository=wac-server -p:ContainerImageTag=local
dotnet publish src/WarriorsAndCavalry.Migrations -c Release -t:PublishContainer -p:ContainerRepository=wac-migrate -p:ContainerImageTag=local
docker build -f artifacts/compose/game.Dockerfile -t wac-game:local ../game-engine
docker compose -f artifacts/compose/docker-compose.yaml up -d
```
