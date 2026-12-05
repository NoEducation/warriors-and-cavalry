// The Aspire app model for Warriors and Cavalry. Run mode (dotnet run) starts every resource locally;
// publish mode (aspire publish) writes a Docker Compose system from the same model.
var builder = DistributedApplication.CreateBuilder(args);

builder.AddDockerComposeEnvironment("compose");

// AppHost:Ephemeral=true (the AppHost tests set it) gives a throwaway Postgres: no data volume, so tests never touch the
// developer's local database, and no pgAdmin.
var ephemeral = bool.TryParse(builder.Configuration["AppHost:Ephemeral"], out var flag) && flag;

var postgres = builder.AddPostgres("postgres");
if (!ephemeral)
{
    postgres.WithDataVolume();
    if (builder.ExecutionContext.IsRunMode)
    {
        postgres.WithPgAdmin();
    }
}

// The database resource is "gamedb" (the connection-string name); the Postgres database inside it is "game".
var db = postgres.AddDatabase("gamedb", databaseName: "game");

// Applies the SQL scripts with DbUp and exits; the server starts only after it finished successfully.
var migrate = builder.AddDotnetProject("migrate", "../WarriorsAndCavalry.Migrations/WarriorsAndCavalry.Migrations.csproj")
    .WithReference(db)
    .WaitFor(db);

var server = builder.AddDotnetProject("server", "../WarriorsAndCavalry.Server/WarriorsAndCavalry.Server.csproj")
    .WithReference(db)
    .WaitForCompletion(migrate)
    .WithHttpHealthCheck("/health");

// AppHost:Latency=80 (and optionally AppHost:Jitter=30) turns on the server's simulated latency: every message to and
// from each client is delayed that many milliseconds each way, so two tabs play as if across the internet. The server
// honours it only in Development (docs/superpowers/specs/2026-12-05-multiplayer-robustness-design.md).
if (int.TryParse(builder.Configuration["AppHost:Latency"], out var latency) && latency > 0)
{
    server.WithEnvironment("Realtime__SimulatedLatency__Milliseconds", latency.ToString(System.Globalization.CultureInfo.InvariantCulture));
    if (int.TryParse(builder.Configuration["AppHost:Jitter"], out var jitter) && jitter > 0)
        server.WithEnvironment("Realtime__SimulatedLatency__JitterMilliseconds", jitter.ToString(System.Globalization.CultureInfo.InvariantCulture));
}

// The game client (game-engine/). Run mode: its own `npm run dev` on port 5180, which the script fixes with
// --strictPort; packages are installed by hand (npm install), as without the AppHost. Publish mode: Aspire builds the
// game (npm run build) into a static-site container that serves dist/ and forwards /hubs to the server, so the
// browser uses one origin in production too. It is the only service with a public endpoint.
//
// Game container: Aspire's built-in static-site publishing replaced the planned nginx Dockerfile, as the spec allowed.
// Aspire picks the images, and currently some are previews or nightlies (the YARP proxy image, and the dashboard that
// AddDockerComposeEnvironment adds). We will change this later.
//
// AppHost:Lan=true (LAN mode, for a second machine on the home network) runs `npm run dev -- --host`, so Vite
// listens on every network interface; the game server stays private behind Vite's /hubs proxy, so only port 5180 needs
// to be reachable. Open http://<this machine's IP>:5180 on the other machine.
var lan = bool.TryParse(builder.Configuration["AppHost:Lan"], out var lanFlag) && lanFlag;

var game = builder.AddJavaScriptApp("game", "../../../game-engine", "dev")
    .WithNpm(install: false);
if (lan)
{
    // npm passes what follows "--" on to the script (vite).
    game.WithArgs("--", "--host");
}
game
    .WithHttpEndpoint(port: 5180, isProxied: false)
    .WithExternalHttpEndpoints()
    .WithReference(server)
    .WaitFor(server)
    .PublishAsStaticWebsite("/hubs", server, options => options.StripPrefix = false);

builder.Build().Run();
