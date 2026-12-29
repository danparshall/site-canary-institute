---
layout: ../../layouts/BlogPostLayout.astro
title: "Arms control for AI"
description: "Nobody \"wins\" an arms race."
date: "2026-12-04"
updated: "2026-12-28"
author: "Daniel Parshall, Ph.D."
area: "compute-verification"
---

*Nobody "wins" an arms race.*

*In alignment with our [AI Usage policy](https://canaryinstitute.ai/about#ai-usage), the Pangram score of [this piece](https://www.pangram.com/history/669e2a7e-cb4b-4dcf-b858-5bab9996a31c): **100% human**.*

---

One common refrain in the AI discourse is "but we can't risk losing the race to China!".  If true, then an apt analogy is that AI is like the nuclear arms race: each side must build as much as it can, as fast as it can, for fear that the other side might build instead.  And while each side would *like* to stop, neither side dares risk the other getting "ahead".[^winner]

But we know how to stop an arms race; we've done it before!  The USA and the USSR were in the mother of all arms races, each having built enough nuclear weapons to destroy each other's populations several times over; and yet, they were able to have a reverse standoff, lowering the tension one step at a time.

There were many tense moments in the early days of the treaty negotiations, which make their own interesting story.  But mostly it came down to finding a way that both sides could "trust, but verify" (*доверяй, но проверяй*).  Both the AI and nuclear scenarios are made more complicated because nuclear power and AI are "dual use" technologies, which can be used for good or ill.  So even today, the IAEA helps make sure that countries aren't creating nuclear weapons, using a two-pronged approach:

- Completeness: make sure all uranium/chips are declared; then you know that only a bad guy would have undeclared material
- Correctness: given that uranium/chips have been declared, make sure that they're being used in a treaty-compliant manner

Completeness for atomic weapons is mostly a matter of tracking down all the uranium miners, making them do accounting and file lots of paperwork, so that every customer is documented.[^mining]

For AI, this is conceptually simple, but challenging to do in practice.  Broadly it means identifying all of the chips, but a lot of compute has already been sold into the world and we don't know where it is; imagine if uranium had some other valuable commercial use and had been widely sold for years before the Manhattan Project.  There are methods to spot datacenters from space, to use direct monitoring of the power grid to identify distributed training, etc; it's an active area of work that needs more attention.  Anything which can't be identified is referred to as "dark compute".

Correctness for atomic power is pretty simple: you have records of uranium in, you have measurements of electricity that went out.  We know how much energy is released per kg of uranium, so add it all up and check for discrepancy.[^bookkeeping]

But for AI it's harder, because on some level this means seeing what the chips themselves are doing.  Actors are justifiably nervous about doing that, because each party will have their own secret methods, which are incredibly valuable and they don't want to risk!

So how can we each be sure that the other is sticking to the treaty, and not using the compute in dangerous ways?  During the Cold War, we realized that you actually *could* make a deal where you do **not** need to see inside the factory... provided you can do inspections of everything coming out of the factory.  It's not widely known, but for roughly twenty years we had American inspectors outside of the Russian missile factory in Votkinsk, and Soviet inspectors outside of the American missile factory in Utah.[^utah]

![Soviet inspectors among dismantled Pershing II missiles, 1989](https://canaryinstitute.ai/images/arms-control-for-ai-inf-pershing-1989.jpg)

*Soviet inspectors at a Pershing II elimination, Pueblo Depot, Colorado, January 1989.*[^photo]

Here's how it worked:

- every box that came out of the factory was first measured for size
- if it was large enough to hold a banned missile, the box was diverted to an inspection station
- the inspectors were *not* allowed to open the box itself, but they *were* allowed to use an x-ray machine to confirm that it didn't contain a missile[^canister]
- since nobody could sneak a missile out undetected, nobody tried... and step by step, the Cold War got less dangerous

So much of the work of "verification" today is focused on the issue of Correctness: verifying that all of the declared compute is being used consistently with the treaty.  One line of approach is the [Glass Perimeter](https://canaryinstitute.ai/blog/cant-trust-then-verify/): network taps make sure each party has a copy of the raw data within the datacenter, but the inspector is only allowed to send home a thumbs up-or-down signal; this lets the operator be willing to expose the raw data.  Another line of approach is ["zero-knowledge proofs"](https://canaryinstitute.ai/blog/zero-sudoku/), which are just what they say on the tin, but they tend to be slow, so they can only run samples instead of verifying *everything*.[^zkdance]

I'm currently wrapping up my residency at [FASR](https://securefrontier.ai).  Most of the work is focused on verification[^getintouch], and we're trying lots of approaches, but they basically round off to "trying to build an x-ray machine that both sides will trust".  If we can do that, we could [stop the stampede](https://canaryinstitute.ai/blog/gaming-the-system/).

[^winner]: in an AI race, the only winner would be AI.

[^mining]: Strictly speaking, IAEA safeguards don't apply to mining or ore processing (INFCIRC/153, para 33); detailed accounting starts once uranium is pure enough for fuel fabrication or enrichment. Since 1997 the Additional Protocol requires countries to declare where their mines are, but not to account for what comes out of them. In practice, completeness leans on snap inspections, satellite imagery, and environmental sampling.

[^bookkeeping]: In practice, the IAEA checks correctness mainly by bookkeeping verified by measurement: every declared batch of nuclear material is counted, weighed, or assayed, and the books have to balance within measurement error, backed by seals and cameras. Monitoring a reactor's heat output is used too, but mostly at research reactors, to confirm nothing extra was irradiated.

[^utah]: The Utah plant was Hercules Plant No. 1 in Magna. Since the Pershing II stage was the largest missile, the Soviets could just check that exiting cargo was smaller than a Pershing II, so they never need to install an x-ray (although they had the right to).  The Americans at Votkinsk needed the x-ray because the banned SS-20 was actually *smaller* than the permitted SS-25, so a size check alone couldn't rule it out.

[^photo]: U.S. DoD photo (public domain).

[^canister]: Strictly speaking, they could have a canister opened, but only eight times per calendar year (INF Inspection Protocol, Section IX, para 14(c)); everything else had to be cleared from the outside.

[^zkdance]: In order to make them work there's a complicated dance which has multiple rounds of "the operator relabels the juicy bits of their solution, and commits the answers; the verifier gets to ask **one question** and confirm that it's consistent with already-known info".  Because the operator has relabeled everything, the verifier doesn't gain any new information this round.  Because the verifier *might* choose to ask a question to which the answer is already known by both parties, the operator can't get away with lying. But because any *one* round might be lucky, they have to do multiple rounds before the verifier can be very sure that the operator is telling the truth.  The combination of "multiple rounds" and "relabeling" is what makes it take so long.

[^getintouch]: if you're interested in working on verification, get in touch with me! And since the cost of a cyberattack is dropping like a brick, please [lock down your accounts](https://unsolicitedadvice.ai/yubikey/) too. There's also [a flyer of neighborhood resilience steps](https://canaryinstitute.ai/papers/neighborhood-resilience-flyer-2026-12.pdf) to print and share.

---

*Daniel Parshall, Ph.D., is a former physicist and data scientist working on AI policy. He can be reached at dan@canaryinstitute.ai*
