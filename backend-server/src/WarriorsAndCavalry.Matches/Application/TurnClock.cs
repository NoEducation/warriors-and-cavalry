using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using WarriorsAndCavalry.Matches.Domain;

namespace WarriorsAndCavalry.Matches.Application;

/// <summary>
/// One timer for every match, beating once per turn length: each beat closes and sends every running match's due turns
/// (by elapsed time, so a late beat closes two rather than drifting) and aborts matches never ready.
/// </summary>
internal sealed class TurnClock(IMatchService matches, IOptions<MatchOptions> options, TimeProvider clock, ILogger<TurnClock> log)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(options.Value.TurnLength, clock);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await matches.CloseDueTurns();
            }
            catch (Exception e)
            {
                // Never let the clock die: every running match depends on it.
                log.LogError(e, "Closing turns failed");
            }
        }
    }
}
