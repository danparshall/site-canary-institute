---
layout: ../../layouts/BlogPostLayout.astro
title: "Plumbers in peril"
description: "Why the trades may be affected by AI quicker than you think"
date: "2026-12-17"
author: "Daniel Parshall, Ph.D."
area: "economic-impacts"
---

Why the trades may be affected by AI quicker than you think

*In alignment with our [AI Usage policy](https://canaryinstitute.ai/about#ai-usage), the Pangram score of [this piece](https://www.pangram.com/history/b60a16bd-a780-4923-9504-0ee9e8b29a21): **100% human**.*

---

There's an old joke about someone asking a handyman for an itemized bill, saying "you only tapped in one nail!", to which the handyman writes out:
- $1 : tapping in one nail
- $99: knowing where to put it

I was thinking about this because I was visiting my mother, who complained about her faucet spraying poorly.  I took a couple of photos of the faucet and Claude told me how to unscrew the cartridge; I then took a photo of the cartridge and Claude found the part on Amazon.  And then it hit me:
*this could have been a $200 call to the plumber, instead of an $8 part*

And this, in turn, set me wondering if the trades are actually going to be the economic refuge from AI that some folks imagine.

There's a well-established idea in economics of jobs as "bundles" of tasks; oftentimes a profession groups tasks together because the overhead of switching off the task from one employee to another is too high.[^coase] There's a related idea that some kinds of business bundle a lucrative activity with an important one.  The classic example is newspapers, which performed the Public Good of investigative journalism[^publicgood], and funded it with classified ads.  But internet companies came along and skimmed the rich cream of advertising; journalism has been in freefall for the past twenty years because of it.

My hypothesis[^spring] is that many trades have the same cream-skimming risk today. There's some difficult portion of diagnosis, and a not-terribly-difficult part of "tapping the nail".  A senior tradesman earns a premium based upon his experience (of which a significant part shows up as better diagnostic ability), which is why even in the trades the top earners get 2-3x what entry-levels do.

To sanity-check this, I used some of our prior work creating the [CDR framework](https://canaryinstitute.ai/blog/measuring-ais-economic-reach) which categorized occupational exposure by each task within it, identifying how challenging a task was both cognitively and physically.  Then I categorized each occupation's "diagnostic share" based on how much of the occupation is diagnosis versus execution.[^weighting]

![Grid of a plumber's O*NET tasks, placed by how much thinking each takes (columns, from "look it up" to "discovery") and how much physical skill (rows, from "at a desk" to "messy, unpredictable physical work"). Installing sinks and pressure-testing for leaks fall in the orange execution zone on the left; repairing pumps, planning the pipe layout and estimating time and materials fall in the blue diagnostic zone on the right.](https://canaryinstitute.ai/images/plumbers-in-peril-zone-diagram.png)

*Categorization of plumber's tasks. Each cell holds actual O\*NET plumber tasks, placed where our classification puts them; an occupation's diagnostic share is the fraction of its tasks in the blue zone.*[^zone]


As described by e.g. Garicano & Rayo,[^relational] normally an apprentice is assigned the grunt work, for which they're paid less than the value they actually deliver, but they receive knowledge and training (effectively, the apprentice is paying the master for their education); the master's incentive is thus to drag out the apprenticeship and cheap labor as long as possible (as many folks who've completed a Ph.D. can attest).  The experts take planning and exceptional cases, and get their own premium for doing so.[^hierarchies]  Over time the apprentice gains practical knowledge via exposure, and moves to becoming a journeyman[^journeyman] and ultimately a master.  As they progress towards being able to handle the more difficult cases (sometimes cognitively difficult, sometimes requiring more dexterity), they eventually earn more.

This is more generally true, in that the greater the fraction of an occupation which is diagnostic or cognitive, the wider the spread in wages.  I used the CDR framework, along with BLS data which describes the spread of wages at the 10th and 90th percentiles of an occupation.  There's an obvious trend in which occupations with a higher cognitive share have a greater ratio between the highest- and lowest-paid workers, which I interpret as the diagnostic premium due to experience (see figure).  I did this with several possible splits of "diagnostic" versus "execution", and the precise zone definition doesn't change the general story.  But a [reproduction package](https://github.com/danparshall/plumbers-in-peril-repro) is available, by all means check for yourself.

![Scatter plot of 720 U.S. occupations: share of the job that is diagnosis (horizontal) against pay spread within the occupation, the 90th-percentile wage divided by the 10th (vertical, log scale). The fitted line rises from just under 2x at zero diagnosis to about 3x at full diagnosis. The trades (drywall installers, tire repairers, welders, auto mechanics, plumbers, HVAC mechanics, electricians) sit in the lower half of diagnosis; accountants, software developers and registered nurses sit at the high end.](https://canaryinstitute.ai/images/plumbers-in-peril-diagnostic-scatter.png)

*Jobs with more diagnosis have wider pay spreads. Each dot is one U.S. occupation; the pay spread is what the top 10% earn divided by what the bottom 10% earn. ([Interactive version](https://canaryinstitute.ai/research/plumbers-in-peril/))*[^scatter]

I suspect that as more and more folks use AI for the diagnosis, it's going to create quite a bit of pressure on the premium that experienced workers enjoy.  I've framed this in terms of the trades because that's been assumed immune from AI, but I think even without advances in robotics (which are [coming rapidly](https://defensesindepth.bio/the-ai-industrial-explosion-part-5-given-agi-automating-physical-production-is-probably-not-that-hard/)) we will see significant labor-market impacts of AI upon any occupation which has a substantial diagnostic component.  

Economists like to talk about "complementary" roles, i.e. those where the human is a critical part that can't be removed[^shoes].  They also talk about how a task needs to carry a lot of context, which will let the worker offload more of the grunt work and become better-paid because they're managing more and more AI agents (notice that this assumes that the human is better at managing multiple AI agents than AI itself).  And this *has* happened in the past, e.g. weaving looms eventually got more efficient and a single operator could keep track of many at a time, and that operator gradually got paid more.  But I think economists underestimate just how much context an AI agent can gather simply by reading and checking documents, and how that balances against the limited time and attention that a human has.

This is especially true for roles which require both diagnosis and customer interaction. How is a doctor who's seen a mere twenty thousand patients supposed to compete against an AI who's read literally every case study (2.5 million[^casereports]), every drug report (40 million[^drugreports]), and every journal article (100 million[^articles]) ever published?  Which patient would prefer a harried and oversubscribed physician, when instead they could [spend all the time they need](https://www.astralcodexten.com/p/our-ai-midwife) with an AI doctor who will evaluate their case history and test results in detail?

Replacing that faucet cartridge was an apprentice's job, but I didn't have to pay an expert to come diagnose it, nor have to wander the aisles at Home Depot looking for the replacement; Claude did the diagnosis and part-finding in seconds. So somewhere out there is an apprentice who didn't learn what a worn cartridge looks like,[^aibecker] as well as a master plumber who is short $200 because of my Claude subscription. Both are unknowingly serving as an existence proof of the changing tides in the labor market.

The mathematicians were the first group of workers to fall, because they have no physical component at all.  The theoretical physicists are next in line.  But soon, AI is coming for everyone's job... if not to eliminate it, at least to eliminate the cognitive premium.

[^coase]: I think of this as the same insight as Coase's theory of the firm, but applied to the occupation.  Coase argued that firms balance their internal coordination costs against their external transaction costs. Becker & Murphy made a similar argument at the job level: how finely work gets divided is limited mostly by the cost of coordinating the tasks across the workers.  Gary S. Becker and Kevin M. Murphy (1992), ["The Division of Labor, Coordination Costs, and Knowledge,"](https://doi.org/10.2307/2118383) *Quarterly Journal of Economics* 107(4): 1137–1160.

[^spring]: I started this work in spring, but realized I'm never going to have time to make it more rigorous; I think the basic gist is likely correct but wouldn't defend the details; primarily what I've got now is a correlational effect.  I'm also not sure this will matter, given [current estimates of AGI timelines](https://blog.aifutures.org/p/q35-timelines-update-looks-like-the).

[^publicgood]: In the literal economics sense of "nonrivalrous and nonexcludable".

[^weighting]: The result holds whether weighting by time or importance.

[^zone]: Every U.S. task in O\*NET is rated on both scales (0–4) by three AI models from different labs, with disagreements resolved in a second round; method in [our earlier post](https://canaryinstitute.ai/blog/measuring-ais-economic-reach).

[^relational]: Luis Garicano and Luis Rayo (2017), ["Relational Knowledge Transfers,"](https://doi.org/10.1257/aer.20160194) *American Economic Review* 107(9): 2695–2730 ([free version](https://researchonline.lse.ac.uk/id/eprint/79076)).  Their answer to "who pays for general training" is a multi-period apprenticeship in which the novice pays for knowledge with labor, and the expert releases knowledge slowly, producing inefficiently long apprenticeships.

[^hierarchies]: Luis Garicano (2000), ["Hierarchies and the Organization of Knowledge in Production,"](https://doi.org/10.1086/317671) *Journal of Political Economy* 108(5): 874–904 (free overview of the model: Garicano and Esteban Rossi-Hansberg (2015), ["Knowledge-Based Hierarchies,"](https://www.nber.org/papers/w20607) *Annual Review of Economics* 7: 1–30).  Workers learn the common problems; rarer, harder ones get passed up to specialist problem-solvers.

[^journeyman]: The name comes from the intermediate phase during which an artisan was paid daily (*journée*) for their labor (as opposed to apprentices paid via room-and-board).  But in several German-speaking countries there's also the *Wanderjahre* during which the journeyman was literally required to travel far from their home to learn new techniques and bring them back to the local guild, a practice which still exists today.

[^scatter]: Pay spread from BLS wage percentiles (2024). Diagnostic share is the fraction of an occupation's O\*NET tasks rated as needing judgment or expertise (C≥2) without heavy unstructured physical work (D≤3), from Canary Institute's three-model task classification. The line is a least-squares fit on log pay spread; diagnostic share explains 38% of the variation. Excludes 42 occupations whose top wages BLS censors at $239,200 (e.g. lawyers, most physicians, top managers); adding them back at the cap leaves the slope unchanged.

[^shoes]: The classic example in economics is left and right shoes; each is worthless without the other (unless you're [Josh Sundquist](https://joshsundquist.com/halloween-costumes)).

[^casereports]: Publications indexed in PubMed as case reports: 2,597,423 as of December 2026 ([live count](https://pubmed.ncbi.nlm.nih.gov/?term=case+reports%5Bpt%5D)).

[^drugreports]: "Over 40 million individual case reports" of suspected adverse effects of medicines and vaccines in VigiBase, the WHO's global database, as of 31 December 2024.  Judith S. Brand et al. (2026), ["VigiBase: Resource Profile Update with a Summary of Global Patterns and Trends in Adverse Event Reports for Medicines and Vaccines,"](https://doi.org/10.1007/s40264-025-01642-6) *Drug Safety* 49(6): 613–629.

[^articles]: Crossref, the main registry of DOIs for scholarly publications, lists 126 million journal articles as of December 2026 ([live count](https://api.crossref.org/types/journal-article/works?rows=0)).  An earlier estimate put the total past 50 million by 2009: Arif E. Jinha (2010), ["Article 50 million: an estimate of the number of scholarly articles in existence,"](https://doi.org/10.1087/20100308) *Learned Publishing* 23(3): 258–263.

[^aibecker]: This is the subject of Garicano & Rayo's newer paper: if AI can do the routine work that juniors use to pay for their training, the apprenticeship may stop paying for itself.  Luis Garicano and Luis Rayo (2025), ["Training in the Age of AI: A Theory of Career Viability,"](https://cepr.org/publications/DP20634) CEPR Discussion Paper No. 20634; an earlier blog version of the argument: ["The AI Becker Problem: Who will train the next generation?"](https://www.siliconcontinent.com/p/the-ai-becker-problem)

---

*Daniel Parshall, Ph.D., is a former physicist and data scientist working on AI policy. He can be reached at dan@canaryinstitute.ai*
