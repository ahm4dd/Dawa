"""Two analytical checks used in Chapter 4.

1. Location privacy cost of H3 snapping (SRS D-06, P-21): distance error and
   eligibility misclassification at the 5 km radius, per H3 resolution.
   Cells are modelled as regular hexagons with the H3 average area per resolution.
2. Notification load per pharmacy and Telegram budget (SRS FR-NOT-030, SAD §15.4.2).
"""
import numpy as np
import pandas as pd

from style import AQUA, BLUE, ORANGE, OUT_DIR, plt, save

H3_AREA_KM2 = {7: 5.161293360, 8: 0.737327598, 9: 0.105332513}  # H3 average hexagon areas
RADIUS = 5.0
PHARM_IN_RADIUS = 15  # pilot assumption for density


def sample_hexagon(side, n, rng):
    """Uniform points in a regular hexagon (pointy-top) centred at 0 via rejection."""
    pts = []
    while sum(len(p) for p in pts) < n:
        xy = rng.uniform(-side, side, (n, 2))
        x, y = np.abs(xy[:, 0]), np.abs(xy[:, 1])
        inside = (x <= side * np.sqrt(3) / 2) & (y <= side - x / np.sqrt(3))
        pts.append(xy[inside])
    return np.concatenate(pts)[:n]


def location_error(seed=5, n=400_000):
    rng = np.random.default_rng(seed)
    rows = []
    density = PHARM_IN_RADIUS / (np.pi * RADIUS**2)
    for res, area in H3_AREA_KM2.items():
        side = np.sqrt(2 * area / (3 * np.sqrt(3)))
        off = sample_hexagon(side, n, rng)  # patient position relative to cell centre
        err = np.hypot(off[:, 0], off[:, 1])
        # Pharmacies uniform in an 8 km disc around the patient.
        r = 8 * np.sqrt(rng.random(n))
        th = rng.uniform(0, 2 * np.pi, n)
        ph = np.c_[r * np.cos(th), r * np.sin(th)]
        d_true = r
        d_cell = np.hypot(ph[:, 0] + off[:, 0], ph[:, 1] + off[:, 1])
        inside_true, inside_cell = d_true <= RADIUS, d_cell <= RADIUS
        wrongly_out = (inside_true & ~inside_cell).sum() / inside_true.sum()
        wrongly_in = (~inside_true & inside_cell).sum() / inside_true.sum()
        exp_pharm_disc = density * np.pi * 8**2
        rows.append(
            {
                "resolution": res,
                "cell_area_km2": area,
                "edge_km": side,
                "mean_error_km": err.mean(),
                "p95_error_km": np.percentile(err, 95),
                "max_error_km": side,
                "share_in_range_wrongly_excluded": wrongly_out,
                "extra_out_of_range_included_per_in_range": wrongly_in,
                "expected_misclassified_pharmacies": (inside_true != inside_cell).mean() * exp_pharm_disc,
            }
        )
    df = pd.DataFrame(rows)
    df.to_csv(OUT_DIR / "location_error.csv", index=False)

    fig, ax = plt.subplots(figsize=(5.6, 2.9))
    x = np.arange(len(df))
    w = 0.38
    b1 = ax.bar(x - w / 2 - 0.01, df.mean_error_km, w, color=BLUE, label="Mean distance error (km)")
    b2 = ax.bar(x + w / 2 + 0.01, df.p95_error_km, w, color=ORANGE, hatch="///", edgecolor="white",
                label="95th-percentile error (km)")
    for bars in (b1, b2):
        for bar in bars:
            ax.annotate(f"{bar.get_height():.2f}", (bar.get_x() + bar.get_width() / 2, bar.get_height()),
                        xytext=(0, 2), textcoords="offset points", ha="center", fontsize=8)
    ax.set_xticks(x)
    ax.set_xticklabels([f"Resolution {r}\n({a:.2f} km² cells)" for r, a in zip(df.resolution, df.cell_area_km2)])
    ax.set_ylabel("Distance between true location\nand cell centre (km)")
    ax.legend(loc="upper right")
    ax.grid(axis="x", visible=False)
    save(fig, "fig4_3_location_error.png")
    return df


def load_and_budget():
    """Broadcasts per pharmacy per hour, and Telegram calls per second."""
    active_hours = 14  # requests spread over the busy part of the day
    peak_factor = 2.0  # busiest hour vs average active hour
    scen = [
        # name, requests/day, pharmacies in city, |E| per request, targets per pharmacy
        ("Pilot (planned)", 30, 15, 15, 1),
        ("Pilot, busy day", 100, 15, 15, 1),
        ("Design average", 1000, 100, 30, 1),
        ("Design average, 3 chats each", 1000, 100, 30, 3),
    ]
    rows = []
    for name, per_day, n_pharm, e, tau in scen:
        per_hour_peak = per_day / active_hours * peak_factor
        per_pharm = per_hour_peak * e / n_pharm
        calls = 2 * per_hour_peak * e * tau / 3600  # send + one final edit per message
        rows.append(
            {
                "scenario": name,
                "requests_per_day": per_day,
                "pharmacies": n_pharm,
                "E": e,
                "targets_per_pharmacy": tau,
                "peak_requests_per_hour": per_hour_peak,
                "broadcasts_per_pharmacy_per_peak_hour": per_pharm,
                "over_P12_cap": per_pharm > 20,
                "telegram_calls_per_s": calls,
                "telegram_budget_share": calls / 25,
            }
        )
    # Design peak from SAD §15.4.2 (60 requests/min).
    for tau in (1, 3):
        calls = 2 * 60 * 30 * tau / 60
        rows.append(
            {
                "scenario": f"Design burst minute (60/min){', 3 chats each' if tau == 3 else ''}",
                "requests_per_day": np.nan,
                "pharmacies": 100,
                "E": 30,
                "targets_per_pharmacy": tau,
                "peak_requests_per_hour": np.nan,  # a one-minute burst, not a sustained hour
                "broadcasts_per_pharmacy_per_peak_hour": np.nan,
                "over_P12_cap": np.nan,
                "telegram_calls_per_s": calls,
                "telegram_budget_share": calls / 25,
            }
        )
    df = pd.DataFrame(rows)
    df.to_csv(OUT_DIR / "load_budget.csv", index=False)

    # Figure 4.4: broadcasts per pharmacy at the peak hour against daily volume.
    vol = np.linspace(10, 1500, 300)
    fig, ax = plt.subplots(figsize=(5.8, 3.0))
    for (n_pharm, e, col, ls, lab) in (
        (15, 15, ORANGE, "-", "Pilot network: 15 pharmacies, all notified"),
        (100, 30, BLUE, "--", "Design network: 100 pharmacies, 30 notified"),
    ):
        y = vol / active_hours * peak_factor * e / n_pharm
        ax.plot(vol, y, color=col, linestyle=ls, label=lab)
    ax.axhline(20, color="#191919", lw=1.0, linestyle=":")
    ax.annotate("Digest threshold P-12 = 20 per hour", (1490, 20), xytext=(0, 3), textcoords="offset points",
                ha="right", fontsize=8)
    ax.set_xlabel("Patient requests per day in the city")
    ax.set_ylabel("Broadcasts per pharmacy\nin the busiest hour")
    ax.set_xlim(0, 1500)
    ax.set_ylim(0, 80)
    ax.legend(loc="upper left", bbox_to_anchor=(0.40, 1.0))
    save(fig, "fig4_4_load_per_pharmacy.png")
    return df


if __name__ == "__main__":
    pd.set_option("display.width", 220)
    print(location_error().round(3).to_string())
    print(load_and_budget().round(3).to_string())
