// Sales forecast: plays out one year many times and counts how often it
// reaches the target.
// Build: GOOS=js GOARCH=wasm go build -ldflags="-s -w" -o ../../wasm/forecast.wasm .
package main

import (
	"math"
	"math/rand"
	"sort"
	"syscall/js"
)

const bins = 24

// simulate returns the yearly totals, sorted. Each month sends `quotes`
// quotations. Each one is won with probability winRate, and order values
// follow a log-normal spread around avg.
func simulate(runs, quotes int, winRate, avg, spread float64, seed int64) []float64 {
	r := rand.New(rand.NewSource(seed))
	sigma := math.Sqrt(math.Log(1 + spread*spread))
	mu := math.Log(avg) - sigma*sigma/2
	totals := make([]float64, runs)
	for i := range totals {
		var sum float64
		for q := 0; q < quotes*12; q++ {
			if r.Float64() < winRate {
				sum += math.Exp(mu + sigma*r.NormFloat64())
			}
		}
		totals[i] = sum
	}
	sort.Float64s(totals)
	return totals
}

func forecast(_ js.Value, a []js.Value) any {
	target := a[0].Float()
	t := simulate(a[1].Int(), a[2].Int(), a[3].Float(), a[4].Float(), a[5].Float(), 517)
	n := len(t)
	hits := n - sort.SearchFloat64s(t, target)
	lo, hi := t[0], t[n-1]
	width := (hi - lo) / bins
	counts := make([]any, bins)
	c := [bins]int{}
	for _, v := range t {
		k := 0
		if width > 0 {
			k = min(int((v-lo)/width), bins-1)
		}
		c[k]++
	}
	for i := range c {
		counts[i] = c[i]
	}
	return map[string]any{
		"chance": float64(hits) / float64(n),
		"low":    t[n/10], "mid": t[n/2], "high": t[n*9/10],
		"min": lo, "max": hi, "counts": counts,
	}
}

func main() {
	js.Global().Set("goForecast", js.FuncOf(forecast))
	select {}
}
