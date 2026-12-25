"""Pilot length: two weeks against four (SRS D-13).

Assumptions: 15 pharmacies; response rate 60%; 100 paired tasks plus 5 other
requests per day; between-pharmacy correlation (ICC) 0.1 or 0.2; the weekly
change in response differs between pharmacies with SD 0.15 on the log-odds scale.
These values are planning assumptions, not measurements.
"""
import numpy as np
from scipy import stats
rng=np.random.default_rng(20261225)
J=15;p=.6
print("95% CI half-width of mean response rate (t, 14 df), pp")
for icc in (.1,.2):
    for wk,n in ((2,100+70),(4,100+140)):
        se=np.sqrt(p*(1-p)/J*(icc+(1-icc)/n)); print(' ICC',icc,wk,'weeks',n,'requests: ±%.1f'%(100*stats.t.ppf(.975,J-1)*se))
print("Power to detect a decline (per-pharmacy slope on log-odds, one-sample t)")
def power(weeks,ntot,or_wk,sd_slope=.15,R=2000):
    days=weeks*7; per=ntot//days; hit=0
    x=np.arange(days)/7; xc=x-x.mean()
    sd0=np.sqrt(.2/.8*np.pi**2/3)
    for _ in range(R):
        a=np.log(p/(1-p))+rng.normal(0,sd0,J); b=np.log(or_wk)+rng.normal(0,sd_slope,J)
        pr=1/(1+np.exp(-(a[:,None]+b[:,None]*x)))
        y=rng.binomial(per,pr)/per
        s=(y*xc).sum(1)/(xc**2).sum()
        hit+=stats.ttest_1samp(s,0).pvalue<.05
    return hit/R
for o in (.8,.7,.6):
    print(' OR/week',o,'2wk %.2f'%power(2,170,o),'4wk %.2f'%power(4,240,o),
      'rate after 2wk %.0f%%, 4wk %.0f%%'%tuple(100/(1+np.exp(-(np.log(1.5)+np.log(o)*w))) for w in (2,4)))
