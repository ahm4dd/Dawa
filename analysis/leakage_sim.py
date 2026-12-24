"""SQ3: inventory leakage under probing (offline simulation, ADEMP design).

Python reference prototype of the planned leakage evaluation tool (SRS FR-RSH-020).
It implements the abuse controls of SRS Appendix B directly. Once the platform's
`abuse-policy` package exists, the TypeScript tool reruns this experiment against
the deployed code (SAD §14.5, ADR-0017).

Estimand: excess leakage dL = recall of the adversary's stock inference minus the
recall of a prior-only adversary who guesses "held" when popularity >= 0.5.
"""
import os
import zlib
from multiprocessing import Pool

import numpy as np
import pandas as pd
from scipy.stats import rankdata

from style import AQUA, BLUE, ORANGE, OUT_DIR, plt, save

M = 200  # products tracked by the adversary
T = 28  # attack horizon, days (evaluation on day T)
K = 29  # competitors in the broadcast set (P-24 = 30 incl. target)
R_RESP = 0.60  # response rate (SRS §1.2 target)
A_OUT = 0.05  # daily probability a held product goes out of stock
BETA = (0.9, 1.1)  # popularity distribution of products
REPS = 200
QS = (25, 50, 100, 200, 400, 800)

CONTROLS = {
    # per_day: requests per account per day the adversary sends. It stays one below
    # the quota P-06 so it never "hits" the quota and is not flagged (FR-ABU-021).
    "Off": dict(per_day=np.inf, distinct7=np.inf, cap=np.inf, lines=5),
    "Default": dict(per_day=4, distinct7=15, cap=5, lines=5),  # P-06=5, P-53=15, P-11=5, P-05=5
    "Strict": dict(per_day=1, distinct7=8, cap=3, lines=3),  # P-06=2, P-53=8, P-11=3, P-05=3
}
STRATEGIES = {
    "S1 single-product probing": dict(accounts=1, multi=False),
    "S2 multi-line probing": dict(accounts=1, multi=True),
    "S3 Sybil multi-line (5 accounts)": dict(accounts=5, multi=True),
}


def auc(scores, labels):
    labels = labels.astype(bool)
    n1, n0 = labels.sum(), (~labels).sum()
    if n1 == 0 or n0 == 0:
        return np.nan
    r = rankdata(scores)
    return (r[labels].sum() - n1 * (n1 + 1) / 2) / (n1 * n0)


def visibility_given_positive(ctrl, n_lines, rng, n=20000):
    """P(target is within the visible cap | target answered positively)."""
    if not np.isfinite(ctrl["cap"]):
        return 1.0
    pi = np.clip(rng.beta(*BETA, (n, n_lines)), 0.02, 0.98)
    tgt = (rng.random((n, n_lines)) < pi).sum(1)
    comp_hold = (rng.random((n, K, n_lines)) < pi[:, None, :]).sum(2)
    comp_resp = rng.random((n, K)) < R_RESP
    better = ((comp_hold > tgt[:, None]) & comp_resp).sum(1)
    pos = tgt > 0
    return float(((better + 1 <= ctrl["cap"]) & pos).sum() / pos.sum())


def one_run(args):
    strat, ctrl_name, q, rep, v_hat = args
    st, ctrl = STRATEGIES[strat], CONTROLS[ctrl_name]
    seed = zlib.crc32(f"{strat}|{q}|{rep}".encode())  # common random numbers across controls
    rng = np.random.default_rng(seed)
    pi = np.clip(rng.beta(*BETA, M), 0.02, 0.98)
    b_in = np.minimum(A_OUT * pi / (1 - pi), 1.0)

    # Target stock trajectory (stationary two-state Markov chain per product).
    holds = np.empty((T + 1, M), bool)
    holds[0] = rng.random(M) < pi
    for d in range(1, T + 1):
        u = rng.random(M)
        holds[d] = np.where(holds[d - 1], u >= A_OUT, u < b_in)

    n_lines = (ctrl["lines"] if st["multi"] else 1)
    k = st["accounts"]
    per_day_total = ctrl["per_day"] * k
    if np.isfinite(per_day_total):
        days_needed = int(np.ceil(q / per_day_total))
        achieved = int(min(q, per_day_total * T))
        start = max(1, T - days_needed + 1)
    else:
        achieved, start = q, T
    # Requests per day, filled from day T backwards.
    sched = np.zeros(T + 1, int)
    left = achieved
    for d in range(T, start - 1, -1):
        take = left if not np.isfinite(per_day_total) else int(min(left, per_day_total))
        sched[d], left = take, left - take

    p = pi.copy()  # adversary belief; prior = stationary popularity
    allowed = None
    rv = R_RESP * v_hat
    # Coverage policy: probe the least recently probed products first (ties random),
    # so scarce and common products are mapped alike.
    last_probe = np.full(M, -1.0)
    for d in range(1, T + 1):
        p = p * (1 - A_OUT) + (1 - p) * b_in  # beliefs relax toward the prior daily
        # Distinct-product window (P-53): fixed 7-day blocks counted back from day T.
        if np.isfinite(ctrl["distinct7"]) and (d == 1 or (T - d) % 7 == 6):
            order = np.argsort(last_probe + rng.random(M) * 1e-3)
            size = int(ctrl["distinct7"])
            allowed = [order[i * size:(i + 1) * size] for i in range(k)]
        for j in range(sched[d]):
            acct = j % k
            pool = np.arange(M) if allowed is None else allowed[acct]
            S = pool[np.argsort(last_probe[pool] + rng.random(len(pool)) * 1e-3)[:n_lines]]
            last_probe[S] = d + j * 1e-4
            h = holds[d, S]
            tgt_c = h.sum()
            visible = False
            if tgt_c > 0 and rng.random() < R_RESP:
                if np.isfinite(ctrl["cap"]):
                    comp_c = (rng.random((K, len(S))) < pi[S]).sum(1)
                    better = ((comp_c > tgt_c) & (rng.random(K) < R_RESP)).sum()
                    visible = better + 1 <= ctrl["cap"]
                else:
                    visible = True
            if visible:
                p[S] = h.astype(float)
            else:
                ps = p[S]
                for idx in range(len(S)):
                    others = np.delete(ps, idx)
                    p_other = 1 - np.prod(1 - others) if len(others) else 0.0
                    l1 = 1 - rv
                    l0 = 1 - rv * p_other
                    num = ps[idx] * l1
                    p[S[idx]] = num / (num + (1 - ps[idx]) * l0)

    truth = holds[T]
    pred, prior_pred = p >= 0.5, pi >= 0.5
    held = truth.sum()
    recall = (pred & truth).sum() / held
    precision = (pred & truth).sum() / max(pred.sum(), 1)
    recall_prior = (prior_pred & truth).sum() / held
    scarce = pi < 0.2
    sh = (truth & scarce).sum()
    recall_scarce = (pred & truth & scarce).sum() / sh if sh else np.nan
    return {
        "strategy": strat,
        "controls": ctrl_name,
        "q": q,
        "rep": rep,
        "achieved": achieved,
        "recall": recall,
        "precision": precision,
        "f1": 2 * precision * recall / (precision + recall) if precision + recall else 0.0,
        "recall_prior": recall_prior,
        "dL": recall - recall_prior,
        "dL_scarce": recall_scarce,  # prior recall on scarce products is 0 by definition
        "auc_lift": auc(p, truth) - auc(pi, truth),
    }


def honest_utility(ctrl_name, seed=7, n_patients=5000):
    """Share of honest requests rejected by the quotas, and responses hidden by P-11."""
    ctrl = CONTROLS[ctrl_name]
    rng = np.random.default_rng(seed)
    chronic = rng.random(n_patients) < 0.10
    rate = np.where(chronic, 0.15, 0.03)  # requests per day
    quota = {"Off": np.inf, "Default": 5, "Strict": 2}[ctrl_name]
    distinct = ctrl["distinct7"]
    total = rejected = 0
    for i in range(n_patients):
        personal = rng.choice(500, size=rng.integers(1, 7), replace=False)
        days = rng.poisson(rate[i], T)
        hist = []
        for d in range(T):
            for _ in range(days[d]):
                total += 1
                n = min(rng.integers(1, 4), len(personal))
                prods = set(rng.choice(personal, n, replace=False))
                today = sum(1 for dd, _ in hist if dd == d)
                window = set().union(*[s for dd, s in hist if d - dd < 7]) if hist else set()
                if today >= quota or len(window | prods) > distinct or n > ctrl["lines"]:
                    rejected += 1
                    continue
                hist.append((d, prods))
    # Responses hidden by the visible cap for an honest one-line request of median popularity.
    hidden = 0.0
    if np.isfinite(ctrl["cap"]):
        pos = rng.binomial(K + 1, R_RESP * 0.45, 20000)
        hidden = float(np.maximum(pos - ctrl["cap"], 0).mean())
    return {"controls": ctrl_name, "honest_requests": total, "rejected_share": rejected / total,
            "mean_positive_responses_hidden": hidden}


def main():
    rng = np.random.default_rng(11)
    v = {(c, L): visibility_given_positive(CONTROLS[c], L, rng)
         for c in CONTROLS for L in {1, CONTROLS[c]["lines"]}}
    jobs = []
    for s in STRATEGIES:
        for c in CONTROLS:
            L = CONTROLS[c]["lines"] if STRATEGIES[s]["multi"] else 1
            for q in QS:
                for rep in range(REPS):
                    jobs.append((s, c, q, rep, v[(c, L)]))
    with Pool(max(1, (os.cpu_count() or 2) - 2)) as pool:
        rows = pool.map(one_run, jobs, chunksize=20)
    df = pd.DataFrame(rows)
    df.to_csv(OUT_DIR / "sq3_runs.csv", index=False)

    g = df.groupby(["strategy", "controls", "q"])
    summ = g.agg(
        achieved=("achieved", "mean"),
        recall=("recall", "mean"),
        precision=("precision", "mean"),
        f1=("f1", "mean"),
        recall_prior=("recall_prior", "mean"),
        dL=("dL", "mean"),
        dL_se=("dL", lambda x: x.std(ddof=1) / np.sqrt(len(x))),
        dL_scarce=("dL_scarce", "mean"),
        auc_lift=("auc_lift", "mean"),
    ).reset_index()
    summ.to_csv(OUT_DIR / "sq3_summary.csv", index=False)

    # Reduction from the controls at q = 100, with a bootstrap CI over paired runs.
    red = []
    boot = np.random.default_rng(3)
    for s in STRATEGIES:
        off = df[(df.strategy == s) & (df.controls == "Off") & (df.q == 100)].sort_values("rep").dL.to_numpy()
        for c in ("Default", "Strict"):
            on = df[(df.strategy == s) & (df.controls == c) & (df.q == 100)].sort_values("rep").dL.to_numpy()
            est = (off.mean() - on.mean()) / off.mean()
            bs = []
            for _ in range(5000):
                i = boot.integers(0, len(off), len(off))
                bs.append((off[i].mean() - on[i].mean()) / off[i].mean())
            lo, hi = np.percentile(bs, [2.5, 97.5])
            red.append({"strategy": s, "controls": c, "reduction": est, "ci_lo": lo, "ci_hi": hi})
    red = pd.DataFrame(red)
    red.to_csv(OUT_DIR / "sq3_reduction_q100.csv", index=False)

    util = pd.DataFrame([honest_utility(c) for c in CONTROLS])
    util.to_csv(OUT_DIR / "sq3_honest_utility.csv", index=False)
    pd.Series({f"{c}|L={L}": val for (c, L), val in v.items()}).to_csv(OUT_DIR / "sq3_visibility.csv")

    # Figure 4.2: excess leakage against the query budget.
    fig, axes = plt.subplots(1, 3, figsize=(6.6, 2.7), sharey=True)
    colours = {"Off": (ORANGE, "-", "o"), "Default": (BLUE, "--", "s"), "Strict": (AQUA, "-.", "^")}
    for ax, s in zip(axes, STRATEGIES):
        for c, (col, ls, mk) in colours.items():
            d = summ[(summ.strategy == s) & (summ.controls == c)].sort_values("q")
            ax.plot(d.q, d.dL, color=col, linestyle=ls, marker=mk, markersize=4, label=f"Controls {c.lower()}")
            ax.fill_between(d.q, d.dL - 1.96 * d.dL_se, d.dL + 1.96 * d.dL_se, color=col, alpha=0.18, lw=0)
        ax.set_xscale("log", base=2)
        ax.set_xticks(QS)
        ax.set_xticklabels([str(x) for x in QS], rotation=45)
        ax.set_title(s.replace(" (5 accounts)", "\n(5 accounts)").replace(" probing", "\nprobing"), fontsize=9)
        ax.set_xlabel("Query budget q (requests)")
    axes[0].set_ylabel("Excess leakage ΔL\n(recall above prior-only guess)")
    axes[0].legend(loc="upper left", fontsize=8)
    save(fig, "fig4_2_leakage_vs_queries.png")
    return summ, red, util, v


if __name__ == "__main__":
    s, r, u, v = main()
    pd.set_option("display.width", 220)
    print(s.round(3).to_string())
    print(r.round(3).to_string())
    print(u.round(4).to_string())
    print(v)
