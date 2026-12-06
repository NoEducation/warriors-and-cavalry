using System.Reflection;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace WarriorsAndCavalry.Shared.Cqrs;

/// <summary>Registers the dispatcher and the handlers. Each module calls <see cref="AddCqrs"/> with its own assembly.</summary>
public static class CqrsRegistration
{
    private static readonly Type[] HandlerInterfaces =
        [typeof(ICommandHandler<>), typeof(ICommandHandler<,>), typeof(IQueryHandler<,>)];

    /// <summary>
    /// Registers <see cref="IDispatcher"/> (once) and, as scoped, every handler class in <paramref name="assemblies"/>.
    /// Safe to call more than once: a handler already registered is not added again.
    /// </summary>
    /// <param name="services">The server's services.</param>
    /// <param name="assemblies">The assemblies to scan for handlers.</param>
    /// <returns>The same services, for chaining.</returns>
    public static IServiceCollection AddCqrs(this IServiceCollection services, params Assembly[] assemblies)
    {
        services.TryAddSingleton<IDispatcher, Dispatcher>();
        foreach (var type in assemblies.SelectMany(assembly => assembly.GetTypes()))
        {
            if (type.IsAbstract || type.IsInterface || type.IsGenericTypeDefinition) continue;
            foreach (var handled in type.GetInterfaces())
            {
                if (handled.IsGenericType && HandlerInterfaces.Contains(handled.GetGenericTypeDefinition()))
                    services.TryAdd(ServiceDescriptor.Scoped(handled, type));
            }
        }
        return services;
    }
}
