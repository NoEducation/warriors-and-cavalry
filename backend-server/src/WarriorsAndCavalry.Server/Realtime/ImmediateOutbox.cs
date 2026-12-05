using Microsoft.AspNetCore.SignalR;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>Sends at once, over the hub: the outbox outside simulated latency.</summary>
internal sealed class ImmediateOutbox(IHubContext<GameHub, IGameClient> hub) : IClientOutbox
{
    public Task Send(string connectionId, Func<IGameClient, Task> send) => send(hub.Clients.Client(connectionId));

    public Task SendToGroup(string group, Func<IGameClient, Task> send) => send(hub.Clients.Group(group));
}
