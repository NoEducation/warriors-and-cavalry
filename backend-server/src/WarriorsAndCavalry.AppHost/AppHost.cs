// The Aspire app model for Warriors and Cavalry. Run mode (dotnet run) starts every resource locally;
// publish mode (aspire publish) writes a Docker Compose system from the same model.
var builder = DistributedApplication.CreateBuilder(args);

builder.AddDockerComposeEnvironment("compose");

var postgres = builder.AddPostgres("postgres").WithDataVolume();
if (builder.ExecutionContext.IsRunMode)
{
    postgres.WithPgAdmin();
}

// The database resource is "gamedb" (the connection-string name); the Postgres database inside it is "game".
var db = postgres.AddDatabase("gamedb", databaseName: "game");

// AddProject<T> is obsolete in Aspire 17 in favour of AddDotnetProject from the Aspire.Hosting.Dotnet package, which
// is not an approved package yet. It still works; switch once the owner approves that package.
#pragma warning disable CS0618
// Applies the SQL scripts with DbUp and exits; the server starts only after it finished successfully.
var migrate = builder.AddProject<Projects.WarriorsAndCavalry_Migrations>("migrate")
    .WithReference(db)
    .WaitFor(db);

var server = builder.AddProject<Projects.WarriorsAndCavalry_Server>("server")
    .WithReference(db)
    .WaitForCompletion(migrate)
    .WithHttpHealthCheck("/health");
#pragma warning restore CS0618

// The game client (game-engine/): its own `npm run dev` on port 5180, which the script fixes with --strictPort.
// Packages are installed by hand (npm install), as without the AppHost.
builder.AddJavaScriptApp("game", "../../../game-engine", "dev")
    .WithNpm(install: false)
    .WithHttpEndpoint(port: 5180, isProxied: false)
    .WithReference(server)
    .WaitFor(server);

builder.Build().Run();
