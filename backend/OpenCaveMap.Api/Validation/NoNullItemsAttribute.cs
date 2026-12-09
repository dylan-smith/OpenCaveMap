using System.Collections;
using System.ComponentModel.DataAnnotations;

namespace OpenCaveMap.Api.Validation;

/// <summary>
/// A list in a request whose items may not be null. The items' own attributes don't run for a null item, so without
/// this one it would pass the contract with none of its fields checked. A missing list is valid here.
/// </summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class NoNullItemsAttribute : ValidationAttribute
{
    public override bool IsValid(object? value)
    {
        return value is not IEnumerable items || items.Cast<object?>().All(item => item is not null);
    }
}
