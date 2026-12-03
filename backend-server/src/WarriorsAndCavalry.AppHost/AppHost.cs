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

// The game client (game-engine/). Run mode: its own `npm run dev` on port 5180, which the script fixes with
// --strictPort; packages are installed by hand (npm install), as without the AppHost. Publish mode: Aspire builds the
// game (npm run build) into a static-site container that serves dist/ and forwards /hubs to the server, so the
// browser uses one origin in production too. It is the only service with a public endpoint.
builder.AddJavaScriptApp("game", "../../../game-engine", "dev")
    .WithNpm(install: false)
    .WithHttpEndpoint(port: 5180, isProxied: false)
    .WithExternalHttpEndpoints()
    .WithReference(server)
    .WaitFor(server)
    .PublishAsStaticWebsite("/hubs", server, options => options.StripPrefix = false);

builder.Build().Run();
