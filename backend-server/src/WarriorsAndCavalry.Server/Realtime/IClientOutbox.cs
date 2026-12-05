namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>How the notifiers reach clients: one connection, or a hub group, each through a call on its client proxy.</summary>
internal interface IClientOutbox
{
    /// <summary>Sends to the client of <paramref name="connectionId"/>; messages to one connection keep their order.</summary>
    Task Send(string connectionId, Func<IGameClient, Task> send);

    /// <summary>Sends to every connection in hub group <paramref name="group"/>.</summary>
    Task SendToGroup(string group, Func<IGameClient, Task> send);
}
