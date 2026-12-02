---
layout: ../../layouts/BlogPostLayout.astro
title: "Distributed AI training is less scary than I thought"
description: "Existing power-grid infrastructure can tell us what we need to know"
date: "2026-12-02"
author: "Daniel Parshall, Ph.D."
area: "compute-verification"
---

*Existing power-grid infrastructure can tell us what we need to know*

*In alignment with our [AI Usage policy](https://canaryinstitute.ai/about#ai-usage), the Pangram score of [this piece](https://www.pangram.com/history/9a8b5be2-5bb2-48cc-a968-d93a2f93f456): **100% human**.*

---

Right now, almost all AI training takes place in enormous datacenters; tracking it all down is an important component of 'verification', the nascent technology that would let us reliably make agreements about how AI is used, so we could [pace the frontier, or even pause it](https://canaryinstitute.ai/blog/most-important-problem/). Each server rack keeps part of the model in memory[^vram], and gets a chunk of the data to process.  After each batch of data, every rack sends its model updates to the other racks, and the One Big Model gets updated.  This happens every batch.  This actually produces a characteristic pulsing of the data center's power consumption, because all of the racks grind through a big pile of data, then stop calculating while the gradients get exchanged, and then start anew with the slightly-freshened model.[^pulse]

But some accursèd soul thought, "what if instead of having 16,000 chips in a single datacenter, we instead put 4,000 chips in each of 4 datacenters?".  Briefly, developers split everything up into "islands", i.e. mini-datacenters, each of which would train on a separate version of the model and do those step-by-step updates internally.  And then every hundred or so steps[^diloco], the models from each island are blended together, to bring them all back into sync.

The disadvantage here is that because the models diverge, you lose a little bit of progress when you reconcile them.  The advantage, as near as I can figure, is that by splitting them up you make it like 20x harder to spot datacenters via satellite... but maybe I'm just paranoid?  We can reliably see datacenters that burn over 10 MW of power, which is around 8,000 homes worth of electricity: we have to get electricity in, and all of that heat has come back out, and it becomes pretty easy to spot with thermal cameras.  But at sizes below that, it's much less reliable.  This has led some folks to be very concerned about [how distributed training might undermine attempts at compute governance](https://arxiv.org/abs/2605.29359) in an AI Pause scenario.

But heat is just the measurement of the energy which came **out**; what if we instead could measure the energy that went **in**?  As a former experimental physicist, I can assure you that we are really, REALLY good at measuring electrical signals!  So if we could check the energy inputs on the power grid directly, how small of an island could we hope to spot?  I decided to consider the case of 1000 islands each composed of a mere 16 chips, making me more accursèd than the folks who came up with DiLoCo[^miri]. I also explored up to islands of 2048 chips, just to cover all the bases; the work has just gone up as a preprint on [arxiv](https://arxiv.org/abs/2611.39777).

![Levels of the power grid, from transmission line to the transformer on a pole](https://canaryinstitute.ai/images/distributed-compute-grid-levels.png)

*A 16-chip island (about 26 kW at the meter) is half or more of a home's service transformer, about 1-5% of one phase of a typical feeder depending on time of day, about 10⁻³ of a 115 kV line, and under 10⁻⁴ only at 345 kV and above.*[^photos]

The most surprising thing is that AI uses quite a lot of power![^coffee] After accounting for cooling and overhead, a 16-chip island would be actively burning around 25 kW of power, about the same as 20 American households.  This means running one inside a house would build up heat quickly: the homeowner would need to install a second air-conditioner to keep it under control, and they'd probably still have snow melting off the roof.  So we can largely rule out residential locations.

There aren't a lot of commercial locations that would work either, because of two simple points.  First, not many businesses average > 25 kW, less than 1 million in the USA.  Second, most businesses are open during the day and closed at night, so they typically have a load factor (average divided by peak usage) around 0.5, whereas AI training would be running 24/7.  Those two points cut it down to only a few thousand locations in the USA that might plausibly hold a training island.

![Bar chart of US commercial buildings by average electric load](https://canaryinstitute.ai/images/distributed-compute-buildings.png)

*US commercial buildings by average electric load. Of the roughly 943,000 that average more than 25 kW, at most a few thousand run flat enough around the clock (load factor above 0.9) to look like a training island.*[^buildings]

The next obvious question is then: why not try to cloak the training datacenter, by putting it on the premises of a host which burns enough power to mask it?  That's technically possible, e.g. at an aluminum smelter.  Of course, there are only 4 such smelters in the USA, and counting everything including chemical companies and refineries, less than 100 sites in the USA that use electricity at that level.  These are mostly in regulated industries, so datacenter construction is likely to be noticed.  Also, a datacenter hosting 20k chips needs at least 5,000 square meters of building and cooling, which is pretty obvious via satellite.

The more an evader tries to split up the compute, then the harder each *individual* island is to spot, but there are many more of them.  All told, under a treaty regime where compute was restricted, it would be pretty easy to identify dark compute in a domestic scenario where we trust the reporting from the smart meters.  Even for a well-below-frontier model, and without any other supplementary data, this would only require tens of thousands of annual inspections in order to catch at least one of the covert islands with 95% probability.  For comparison, OSHA does around 30k inspections per year[^osha], so this is definitely tractable.

![Line chart of inspections a year needed against island size](https://canaryinstitute.ai/images/distributed-compute-inspections.png)

*Random inspections a year needed to catch a covert training run within two years, by island size. Smaller runs need fewer islands, so they are harder to find. The dotted line is the worst case scenario in which small islands might be hiding at very large hosts.*[^inspections]

Ultimately it comes down to physics: an evader can split the chips up as much as they like, but running those calculations has to get the energy from somewhere. So the more accursèd you get, the more meters you'll light up.



[^vram]: This is why it's convenient to do the training in one big datacenter: you can split the model up across the VRAM, but each rack can access the memory from any other rack as needed

[^pulse]: Meta reported "instant fluctuations of power consumption across the data center on the order of tens of megawatts" while training Llama 3 ([Llama 3 paper](https://arxiv.org/abs/2407.21783), §3.3.4). NVIDIA puts the swings at "tens or hundreds of megawatts" at scale, repeating anywhere from about once a second to once every tens of seconds ([NVIDIA 2025](https://arxiv.org/abs/2508.14318)). That rhythm is distinctive enough to tell training apart from inference in a facility's power data: on simulated traces, Kimpson and colleagues catch at least 96% of undisguised training runs at a 1% false-alarm rate ([Kimpson, Baker & Graham 2026](https://arxiv.org/abs/2610.30182)).

[^diloco]: The original DiLoCo paper used 500 steps between syncs, and found "very mild" degradation up to 1,000 ([Douillard et al. 2023](https://arxiv.org/abs/2311.08105)). INTELLECT-1 and Streaming DiLoCo both used 100 ([INTELLECT-1](https://arxiv.org/abs/2412.01152), [Streaming DiLoCo](https://arxiv.org/abs/2501.18512)).

[^miri]: And less flippantly, this is the largest amount of compute that would be permitted under the MIRI treaty proposal without triggering KYC requirements

[^coffee]: But that energy usage is amortized over billions of prompts, so don't feel bad about using it; if you really want an offset, heat your coffee for 1 second less in the microwave. A short chatbot prompt uses roughly 0.3 Wh ([Epoch AI](https://epoch.ai/gradient-updates/how-much-energy-does-chatgpt-use)), almost exactly the same.

[^osha]: 30,273 federal OSHA inspections in FY2025 ([OSHA](https://www.osha.gov/enforcement/current-enforcement-summary)).

[^photos]: Grid photos from Wikimedia Commons, downscaled and cropped: transmission line, Stefan Andrej Shambora (CC BY 2.0); transmission substation, Christian David (CC BY-SA 4.0); distribution substation and feeder, Tonyglen14 (CC BY 2.0); pad-mounted transformer, Tessa Bury (CC BY 4.0); pole-mounted transformer, Kkiefuik (CC BY-SA 4.0). The combined figure is CC BY-SA 4.0. The island's share at each level is from [the paper](https://arxiv.org/abs/2611.39777); feeder sizes are from [Portland General Electric's published feeder peak loads](https://services6.arcgis.com/eqsXlDArbs19VWhn/ArcGIS/rest/services/PGE_Distribution_System_Data/FeatureServer/0) (559 feeders, median peak 6.5 MVA).

[^buildings]: Building counts by average load from EIA's [Commercial Buildings Energy Consumption Survey 2018](https://www.eia.gov/consumption/commercial/data/2018/) public-use microdata. Load factors from the [Building Data Genome Project 2](https://github.com/buds-lab/building-data-genome-project-2) (measured meters; 0.8% of buildings averaging over 50 kW are flat) and NREL's [ComStock](https://oedi-data-lake.s3.amazonaws.com/nrel-pds-building-stock/end-use-load-profiles-for-us-building-stock/2025/comstock_amy2018_release_3/) (nationally representative model; about 0.002%). Details in [the paper](https://arxiv.org/abs/2611.39777).

[^inspections]: Island counts and candidate host sites from [the paper](https://arxiv.org/abs/2611.39777), for a run finishing within two years with H100s and a 1 Gbps link per island. Training-compute scales: GPT-4 per [Epoch AI](https://epoch.ai/data-insights/models-over-1e25-flop) (about 2×10²⁵ FLOP); 10²⁶ FLOP was the reporting threshold in US Executive Order 14110 (2023, since rescinded); Mythos is a public estimate, not a disclosed figure.

---

*Daniel Parshall, Ph.D., is a former physicist and data scientist working on AI policy. He can be reached at dan@canaryinstitute.ai*
