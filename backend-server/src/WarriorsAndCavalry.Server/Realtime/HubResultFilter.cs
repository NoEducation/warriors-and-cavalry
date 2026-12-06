using Microsoft.AspNetCore.SignalR;
using WarriorsAndCavalry.Contracts.Realtime;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// The outermost hub filter: puts every hub method's answer on the wire as a <see cref="HubResult"/>. An
/// <see cref="OperationResult"/> becomes its value or its refusal code; any other return value is a success. A
/// <see cref="HubException"/> (only <c>ProtocolMismatch</c>) passes through. Any other exception is the one place
/// unexpected failures are handled: it is logged, the caller gets <c>ServerError</c> without detail, and its connection
/// is closed.
/// </summary>
/// <param name="log">Where unexpected failures are logged.</param>
internal sealed partial class HubResultFilter(ILogger<HubResultFilter> log) : IHubFilter
{
    public async ValueTask<object?> InvokeMethodAsync(
        HubInvocationContext invocationContext, Func<HubInvocationContext, ValueTask<object?>> next)
    {
        try
        {
            return await next(invocationContext) switch
            {
                OperationResult { Success: true } result => HubResult.Success(result.BoxedValue),
                OperationResult result => HubResult.Refused(result.Error!.Code),
                var value => HubResult.Success(value),
            };
        }
        catch (HubException)
        {
            throw;
        }
        catch (Exception e)
        {
            var context = invocationContext.Context;
            Failed(e, invocationContext.HubMethodName, context.ConnectionId);
            _ = AbortAfterReply(context);
            return HubResult.Refused(OperationErrors.ServerError.Code);
        }
    }

    /// <summary>
    /// How long the connection stays open after a failed call, so its <c>ServerError</c> reply is written first:
    /// SignalR drops every write once a connection is aborted, and the reply is written only after this filter returns.
    /// </summary>
    private static readonly TimeSpan ReplyGrace = TimeSpan.FromMilliseconds(250);

    private static async Task AbortAfterReply(HubCallerContext context)
    {
        await Task.Delay(ReplyGrace, CancellationToken.None);
        context.Abort();
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Hub call {Method} failed on connection {ConnectionId}; closing it")]
    private partial void Failed(Exception exception, string method, string connectionId);
}
