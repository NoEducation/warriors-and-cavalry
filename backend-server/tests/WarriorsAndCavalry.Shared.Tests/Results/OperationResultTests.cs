using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Shared.Tests.Results;

public sealed class OperationResultTests
{
    [Fact]
    public void Ok_Succeeds_WithNoError()
    {
        var result = OperationResult.Ok();

        Assert.True(result.Success);
        Assert.Null(result.Error);
    }

    [Fact]
    public void Fail_CarriesTheError()
    {
        OperationResult result = OperationErrors.LobbyFull;

        Assert.False(result.Success);
        Assert.Equal("LobbyFull", result.Error!.Code);
    }

    [Fact]
    public void OkOfT_CarriesTheValue()
    {
        OperationResult<string> result = "view";

        Assert.True(result.Success);
        Assert.Equal("view", result.Value);
    }

    [Fact]
    public void FailOfT_HasNoValue()
    {
        OperationResult<string> result = OperationErrors.NotHost;

        Assert.False(result.Success);
        Assert.Null(result.Value);
        Assert.Equal(OperationErrors.NotHost, result.Error);
    }

    [Fact]
    public void OkOfT_RefusesNull() => Assert.Throws<ArgumentNullException>(() => OperationResult<string>.Ok(null!));

    [Fact]
    public void BoxedValue_IsTheValue_OrNull()
    {
        OperationResult<string> ok = "view";
        OperationResult<string> failed = OperationErrors.LobbyFull;

        Assert.Equal("view", ((OperationResult)ok).BoxedValue);
        Assert.Null(((OperationResult)failed).BoxedValue);
        Assert.Null(OperationResult.Ok().BoxedValue);
    }
}
