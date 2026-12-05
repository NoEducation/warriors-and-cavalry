using WarriorsAndCavalry.Server.Matches;
using WarriorsAndCavalry.Server.Persistence;
using WarriorsAndCavalry.Server.QuickMatch;
using WarriorsAndCavalry.Server.Realtime;

var builder = WebApplication.CreateBuilder(args);
builder.AddServiceDefaults();
builder.AddPersistence();
builder.Services.AddRealtime();
builder.Services.AddMatches();
builder.Services.AddQuickMatch();

var app = builder.Build();
app.MapDefaultEndpoints();
app.MapRealtime();
app.MapMatches();
app.Run();
