"""SQ1 pre-pilot estimate: phone search versus reverse broadcast (Monte Carlo).

This is a model, not pilot data. Every parameter is an assumption listed in
PARAMS and reported in Chapter 3 (Table 3.4). The pilot replaces these
assumptions with measurements.

A search task = one medicine with a given popularity (probability that a pharmacy
stocks it). Both methods face the SAME stock realisation in the same 15 pharmacies,
so the two times form a matched pair, as in the planned field protocol.
"""
import numpy as np
import pandas as pd
from scipy import stats

from style import AQUA, BLUE, ORANGE, OUT_DIR, plt, save

PARAMS = {
    "n_pharmacies": 15,  # pilot size (Chapter 1, O1); all inside the radius
    "t_max": 60.0,  # minutes; = request lifetime P-03 and the phone time budget
    "strata": {"Common": 0.70, "Moderate": 0.35, "Scarce": 0.10},
    # Platform
    "response_rate": 0.60,  # SRS §1.2 target
    # Responder latency, lognormal. Scenario A is fitted to Phua et al. (2018):
    # median 10 min, 80th percentile 35 min. Scenario B: one-tap answers, median 3 min.
    "latency": {"A (Phua-based)": (10.0, 35.0), "B (one-tap)": (3.0, 7.0)},
    # Phone search
    "p_answer": 0.75,  # pharmacy picks up the phone
    "lookup_min": 0.5,  # find number and dial
    "ring_out_min": 0.75,  # unanswered call
    "talk_median_min": 2.0,  # answered call incl. checking the shelf
    "talk_sigma": 0.5,
}
Z80 = stats.norm.ppf(0.80)


def lognorm_params(median, p80):
    return np.log(median), np.log(p80 / median) / Z80


def simulate(n_tasks, popularity, rng, response_rate=None, scenario="A (Phua-based)"):
    p = PARAMS
    r = p["response_rate"] if response_rate is None else response_rate
    n, tmax = p["n_pharmacies"], p["t_max"]
    holds = rng.random((n_tasks, n)) < popularity

    # Platform: min latency over pharmacies that hold the item and answer.
    mu, sigma = lognorm_params(*p["latency"][scenario])
    answers = rng.random((n_tasks, n)) < r
    latency = rng.lognormal(mu, sigma, (n_tasks, n))
    t = np.where(holds & answers, latency, np.inf).min(axis=1)
    platform = np.minimum(t, tmax)
    platform_found = t <= tmax

    # Phone: sequential calls in a random order until the first "yes".
    picked = rng.random((n_tasks, n)) < p["p_answer"]
    talk = rng.lognormal(np.log(p["talk_median_min"]), p["talk_sigma"], (n_tasks, n))
    call_time = p["lookup_min"] + np.where(picked, talk, p["ring_out_min"])
    order = rng.permutation(n)
    cum = np.cumsum(call_time[:, order], axis=1)
    success = (holds & picked)[:, order]
    first = np.where(success.any(axis=1), success.argmax(axis=1), -1)
    t_phone = np.where(first >= 0, cum[np.arange(n_tasks), np.maximum(first, 0)], np.inf)
    phone = np.minimum(t_phone, tmax)
    phone_found = t_phone <= tmax
    # Calls placed before success or before the time cap (patient effort).
    calls_by_cap = (cum <= tmax).sum(axis=1)
    simulate.last_calls = np.where(phone_found, first + 1, np.maximum(calls_by_cap, 1))
    return phone, phone_found, platform, platform_found


def hodges_lehmann_paired(d):
    d = np.asarray(d)
    i, j = np.triu_indices(len(d))
    return float(np.median((d[i] + d[j]) / 2))


def main(seed=20261223):
    rng = np.random.default_rng(seed)
    rows, curves = [], {}
    n_tasks = 20_000
    for scen in PARAMS["latency"]:
        for name, pop in list(PARAMS["strata"].items()) + [("All (equal mix)", None)]:
            if pop is None:
                parts = [simulate(n_tasks // 3, q, rng, scenario=scen) for q in PARAMS["strata"].values()]
                ph, phf, pl, plf = (np.concatenate(x) for x in zip(*parts))
                calls = None
            else:
                ph, phf, pl, plf = simulate(n_tasks, pop, rng, scenario=scen)
                calls = simulate.last_calls
            for method, t, f in (("Phone", ph, phf), (f"Platform {scen}", pl, plf)):
                if method == "Phone" and scen != "A (Phua-based)":
                    continue
                q1, med, q3 = np.percentile(t, [25, 50, 75])
                rows.append(
                    {
                        "stratum": name,
                        "method": method,
                        "median_min": med,
                        "q1": q1,
                        "q3": q3,
                        "fill_rate": f.mean(),
                        "mean_calls": calls.mean() if (method == "Phone" and calls is not None) else np.nan,
                    }
                )
            if name == "All (equal mix)":
                curves[f"Platform {scen}"] = pl
                curves["Phone"] = ph
    res = pd.DataFrame(rows)
    res.to_csv(OUT_DIR / "sq1_discovery_summary.csv", index=False)

    # Sensitivity to the response rate (all strata, scenario A and B).
    sens = []
    for scen in PARAMS["latency"]:
        for r in (0.3, 0.6, 0.9):
            parts = [simulate(n_tasks // 3, q, rng, response_rate=r, scenario=scen) for q in PARAMS["strata"].values()]
            ph, phf, pl, plf = (np.concatenate(x) for x in zip(*parts))
            sens.append(
                {
                    "scenario": scen,
                    "response_rate": r,
                    "platform_median": np.median(pl),
                    "platform_fill": plf.mean(),
                    "phone_median": np.median(ph),
                    "phone_fill": phf.mean(),
                    "hl_phone_minus_platform": hodges_lehmann_paired(rng.choice(ph - pl, 3000, replace=False)),
                }
            )
    sens = pd.DataFrame(sens)
    sens.to_csv(OUT_DIR / "sq1_sensitivity.csv", index=False)

    # Power of the planned primary test (Wilcoxon signed-rank, Pratt) with 100 pairs.
    power = []
    for scen in PARAMS["latency"]:
        for r in (0.3, 0.6, 0.9):
            for n_pairs in (50, 100):
                sig, hls = 0, []
                reps = 1000
                for _ in range(reps):
                    parts = [
                        simulate(n_pairs // 3 + (1 if k < n_pairs % 3 else 0), q, rng, response_rate=r, scenario=scen)
                        for k, q in enumerate(PARAMS["strata"].values())
                    ]
                    ph, _, pl, _ = (np.concatenate(x) for x in zip(*parts))
                    d = ph - pl
                    if np.all(d == 0):
                        continue
                    p = stats.wilcoxon(ph, pl, zero_method="pratt").pvalue
                    sig += p < 0.05
                    hls.append(hodges_lehmann_paired(d))
                power.append(
                    {
                        "scenario": scen,
                        "response_rate": r,
                        "n_pairs": n_pairs,
                        "power": sig / reps,
                        "median_hl": float(np.median(hls)),
                    }
                )
    power = pd.DataFrame(power)
    power.to_csv(OUT_DIR / "sq1_power.csv", index=False)

    # Figure 4.1: cumulative share of tasks with a confirmed availability.
    fig, ax = plt.subplots(figsize=(6.3, 3.4))
    grid = np.linspace(0, PARAMS["t_max"], 241)
    styles = {
        "Phone": (ORANGE, "-", "Phone search (sequential calls)"),
        "Platform A (Phua-based)": (BLUE, "--", "Platform, latency scenario A (median 10 min)"),
        "Platform B (one-tap)": (AQUA, "-.", "Platform, latency scenario B (median 3 min)"),
    }
    finals = {}
    for key, (c, ls, lab) in styles.items():
        t = curves[key]
        share = [(t[t < PARAMS["t_max"]] <= g).sum() / len(t) for g in grid]
        ax.plot(grid, share, color=c, linestyle=ls, label=lab)
        finals[key] = share[-1]
    # End labels, spread vertically so they never overlap.
    for i, (key, v) in enumerate(sorted(finals.items(), key=lambda kv: -kv[1])):
        ax.annotate(f"{v:.0%}", (grid[-1], v), xytext=(4, 7 - 7 * i), textcoords="offset points",
                    va="center", fontsize=8)
    ax.set_xlabel("Minutes from start of search")
    ax.set_ylabel("Share of search tasks with a\nconfirmed availability")
    ax.set_xlim(0, PARAMS["t_max"] + 4)
    ax.set_ylim(0, 1)
    ax.yaxis.set_major_formatter(plt.matplotlib.ticker.PercentFormatter(1.0))
    ax.legend(loc="lower right")
    save(fig, "fig4_1_discovery_cdf.png")
    return res, sens, power


if __name__ == "__main__":
    r, s, p = main()
    pd.set_option("display.width", 200)
    print(r.round(3).to_string())
    print(s.round(3).to_string())
    print(p.round(3).to_string())
