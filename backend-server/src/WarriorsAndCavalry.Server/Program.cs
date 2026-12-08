using WarriorsAndCavalry.Lobby;
using WarriorsAndCavalry.Matches;
using WarriorsAndCavalry.Server.Operations;
using WarriorsAndCavalry.Server.Persistence;
using WarriorsAndCavalry.Server.Realtime;

var builder = WebApplication.CreateBuilder(args);
builder.AddServiceDefaults();
builder.AddPersistence();
builder.Services.AddRealtime();
builder.Services.AddLobby();
builder.Services.AddMatches();
builder.Services.AddOperations();

var app = builder.Build();
app.MapDefaultEndpoints();
app.MapRealtime();
app.MapLobby();
app.MapMatches();
app.MapOperations();
app.Run();
