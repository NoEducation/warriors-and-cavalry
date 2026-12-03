using WarriorsAndCavalry.Server.Persistence;
using WarriorsAndCavalry.Server.Realtime;

var builder = WebApplication.CreateBuilder(args);
builder.AddServiceDefaults();
builder.AddPersistence();
builder.Services.AddRealtime();

var app = builder.Build();
app.MapDefaultEndpoints();
app.MapRealtime();
app.Run();
