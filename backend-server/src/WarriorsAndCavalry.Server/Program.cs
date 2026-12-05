using WarriorsAndCavalry.Server.Lobby;
using WarriorsAndCavalry.Server.Matches;
using WarriorsAndCavalry.Server.Persistence;
using WarriorsAndCavalry.Server.Realtime;

var builder = WebApplication.CreateBuilder(args);
builder.AddServiceDefaults();
builder.AddPersistence();
builder.Services.AddRealtime();
builder.Services.AddLobby();
builder.Services.AddMatches();

var app = builder.Build();
app.MapDefaultEndpoints();
app.MapRealtime();
app.MapLobby();
app.MapMatches();
app.Run();
