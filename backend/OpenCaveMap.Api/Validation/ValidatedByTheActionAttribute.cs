using Microsoft.AspNetCore.Mvc.ApplicationModels;
using Microsoft.AspNetCore.Mvc.Filters;

namespace OpenCaveMap.Api.Validation;

/// <summary>
/// Turns off, for one action, the 400 that <c>[ApiController]</c> answers with before the action runs when the model
/// binder couldn't read a value. The action's validator then words that problem itself, keyed by the field's camelCase
/// path, and reports it with the request's other problems. For a form, whose values are all text the binder parses,
/// such as an import's recordings[i].surveyDate.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class ValidatedByTheActionAttribute : Attribute, IActionModelConvention
{
    public void Apply(ActionModel action)
    {
        ArgumentNullException.ThrowIfNull(action);

        // The filter is added by a factory the framework keeps internal, so it's known by name. Should the name change,
        // the API tests of a value the binder can't read fail.
        var automaticBadRequests = action.Filters
            .Where(filter => filter is IFilterFactory && filter.GetType().Name == "ModelStateInvalidFilterFactory")
            .ToList();

        foreach (var filter in automaticBadRequests)
        {
            action.Filters.Remove(filter);
        }
    }
}
