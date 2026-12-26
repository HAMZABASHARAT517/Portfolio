using System.Runtime.InteropServices.JavaScript;

namespace WeldCost;

/// <summary>Compares what one job costs with different welding processes.</summary>
public static partial class Cost
{
    public static void Main() { }

    /// <summary>
    /// Returns filler kg, welder hours, filler cost and labour cost.
    /// Hours count the whole shift: the arc only burns for part of it.
    /// </summary>
    [JSExport]
    public static double[] Job(double weldMetalKg, double labourPerHour,
        double fillerPrice, double efficiencyPct, double depositKgPerHour, double arcOnPct)
    {
        if (efficiencyPct <= 0 || depositKgPerHour <= 0 || arcOnPct <= 0) return [0, 0, 0, 0];
        double filler = weldMetalKg / (efficiencyPct / 100);
        double hours = weldMetalKg / depositKgPerHour / (arcOnPct / 100);
        return [filler, hours, filler * fillerPrice, hours * labourPerHour];
    }
}
