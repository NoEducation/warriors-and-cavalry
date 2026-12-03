using DbUp.Engine.Output;

namespace WarriorsAndCavalry.Migrations;

/// <summary>Writes DbUp's log lines, with their level, to a <see cref="TextWriter"/>.</summary>
/// <param name="writer">Where the lines go, for example <see cref="Console.Out"/>.</param>
internal sealed class TextWriterUpgradeLog(TextWriter writer) : IUpgradeLog
{
    public void LogTrace(string format, params object[] args) => Write("trace", format, args);

    public void LogDebug(string format, params object[] args) => Write("debug", format, args);

    public void LogInformation(string format, params object[] args) => Write("info", format, args);

    public void LogWarning(string format, params object[] args) => Write("warn", format, args);

    public void LogError(string format, params object[] args) => Write("error", format, args);

    public void LogError(Exception ex, string format, params object[] args)
    {
        Write("error", format, args);
        writer.WriteLine(ex);
    }

    private void Write(string level, string format, object[] args) =>
        writer.WriteLine($"[{level}] {(args.Length == 0 ? format : string.Format(format, args))}");
}
