# Workspace Insights: how the insights are decided

DRAFT. This documents the "if X happens, do Y" logic behind the Insights panel. The code lives in `src/insights.ts`; keep the two in step. All figures in the prototype are example data. The thresholds below are starting points to agree with Revenue / Trading.

## 1. The 3x3x3 position

Every hotel, and every group of hotels, is described by three metrics. Each is measured against **last year** and sorted into one of three states.

| Metric | Measured as | State 1 | State 2 | State 3 |
|---|---|---|---|---|
| Occupancy | Occupancy vs last year, in points | **Ahead** (+1 pt or more) | **On track** | **Behind** (−1 pt or worse) |
| Flex rate | Average flex rate paid vs last year, in % | **Up** (+1% or more) | **Flat** | **Back** (−1% or worse) |
| Pace | Pickup vs last year, in points | **Gaining** (+0.5 pt or more) | **Holding** | **Falling** (−0.5 pt or worse) |

Why three metrics and not RevPAR vs plan: RevPAR can be behind because the hotel is priced too high or too low, and the cause needs a different fix. Occupancy says whether rooms are selling, flex rate says what price we are asking, and pace says which way demand is moving.

For a group of hotels (a segment, a region, a filtered view) the position is the average of its hotels. Insights are decided per hotel and then counted, so an average cannot hide a problem.

## 2. Segments

Segments are pre-built location types, taken from the Commercial Digest: Central London, Inner London, Outer London, Hub, Airports, City Centre, Cultural, Key Town, Coastal, Adventure, Town, City Suburb. A hotel belongs to one segment. They can be combined with geography filters (for example Coastal + Wales) and saved as a view.

Open question: whether segments should stay fixed, or whether users can define their own behavioural groups. For now they are fixed and shared.

## 3. What each metric drills into

| Metric | Drill-down |
|---|---|
| Flex rate | **Price anchors** (Volume, Rate, Cap vs last year, and whether set off-model). **Price bands** (share of site nights overpriced / priced correctly / underpriced, by band). **Discount model** (share of room nights on discounted rates, and ARR dilution). |
| Pace | **By channel**. Share of rooms last year, share of rooms this year, and pace in points (this year minus last year). Groups are Direct, OTAs, and Other. TMC sits under Other. There is no Position column. |
| Occupancy | **Occupancy curve vs required**. The key matches the other charts: dashed required, light last year, solid this year. |

## 4. The rules

Each rule is tested against every hotel in view. A card shows when at least one hotel meets it, ranked by urgency then by number of hotels. "Build a change" is pre-loaded with only the hotels that meet the rule. Cards about selling demand too cheap are marked **Spill**. Cards about rooms left empty because the rate is too high are marked **Spoil**. IR7 and IR8 are neither.

| ID | Urgency | If (all must be true) | Then | Next step | Digest basis |
|---|---|---|---|---|---|
| IR1 Rate is down but demand has not responded | High | Flex rate **Back** · Occupancy **Behind** · Pace not **Gaining** | Rate cuts are not buying volume. Review price anchors: check for off-model anchors holding rates down, then reset. | Build a change | "Review weekend rates where occupancy has stalled"; slide 63 on bumpers preventing downward movement |
| IR2 Priced above current demand | High | Flex rate **Up** · Occupancy **Behind** · Pace **Falling** | Invest on the soft site nights (weekends, short lead) with targeted anchor reductions, not broad discounting. | Build a change | Slides 17, 65: target soft site nights, invest earlier |
| IR3 Strong demand, rate not keeping up | Medium | Occupancy **Ahead** · Pace **Gaining** · Flex rate not **Up** | Raise anchors on qualifying site nights to avoid spilling demand at a low rate. | Build a change | Slide 23: Inner/Outer London ahead of required, pricing opportunity to prevent spill |
| IR4 OTA restrictions may be holding demand back | Medium | (Occupancy **Behind** or Pace **Falling**) · Forecast occupancy under **90%** · **14%+** of site nights stalled | Open up to OTAs on the stalled nights: relax share caps and minimum length of stay, then watch cancellations. | Build a change | Slides 70, 75, 82: relaxing restrictions supported Dublin and Hub; forward stalling 12%, 19% in OTA-heavy markets |
| IR5 Protect rate at high occupancy | Low | Occupancy **Ahead** · Forecast occupancy **90%+** | Keep OTA restrictions in place so direct and higher-rate demand can fill the remaining rooms. | Build a change | Slide 82: a site must forecast above 90% before it is assessed for a restriction |
| IR6 Discounting is diluting rate | Medium | Occupancy not **Behind** · Flex rate **Back** · Over **35%** of room nights on discounted rates | Tighten the discount model: close the lowest discount class and shorten promotion windows. | Build a change | Slide 7: Free Breakfast promotion cut booked ARR by £1.20 |
| IR7 Price does not look like the problem | Medium | Occupancy **Behind** · Pace **Falling** · Flex rate **Flat** · **60%+** of site nights priced correctly | Anchors, bands and discounts look healthy. Test a more or less aggressive strategy before changing anchors. | **Simulate scenario** | Slide 65: "softer demand, rather than rate alone, drove the decline" |
| IR8 Pickup is slowing | Low | Occupancy not **Behind** · Pace **Falling** | Check pace by channel for the cause (promotion pull-forward, OTA stalls), then test a firmer or softer strategy. | **Simulate scenario** | Slide 2: possible pull-forward at the close of the promotion |

### The two routes out of Insights

- **Build a change**: the failure is in the pricing levers (anchors, bands, discounts, OTA restrictions) and the recommendation is clear (IR1 to IR6).
- **Simulate scenario**: the levers look healthy, or the cause is unclear (IR7, IR8). The scenario page has a strategy slider from volume-led to rate-led, showing the likely effect on occupancy, pace, flex rate and RevPAR.

## 5. To confirm with the business

- The state thresholds in section 1 (±1 pt, ±1%, ±0.5 pt).
- The OTA thresholds: 90% forecast occupancy and 14% stalled site nights.
- The discount share (35%) and the priced-correctly share (60%).
- Whether the rules should vary by segment (for example Airports are mostly one-night stays, so minimum length of stay matters less).
- Whether IR5 should close OTAs automatically or only recommend it.
