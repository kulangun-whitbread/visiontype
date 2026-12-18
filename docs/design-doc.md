# RMS Visiontype — design notes

These notes describe the prototype and the design decisions made while shaping it. In chat this file may be referred to as the design documentation. Figures on screen are example data. The story clock is Monday 14 December 2026.

## What the prototype is

RMS Visiontype is a clickable prototype of a revenue management system for Whitbread's hotel estate. It is a design surface for pricing managers, not a live pricing engine. The estate, the rates, and the recommendations are illustrative so the screens can be walked through with real-looking hotels.

The app title is **RMS Visiontype**. Data on screen is stamped **Updated 2 min ago**.

Four places do the work:

- **Overview** is the estate snapshot: what needs a person, what the engine already applied, and how each location type is trading.
- **Decisions** is the queue of price changes waiting for approval, with the recommendation drawn out night by night.
- **Workspace** is where a manager filters the estate, reads a metric, and builds a change.
- **Progress** is what happened after a decision, including periods that have already passed.

## Purpose

A pricing manager needs three things in one place.

1. See the position against one comparison at a time: last year, or this year's forecast. Occupancy, flex rate, pace and revenue all use that choice. Off model stays a share of hotels, because it has no forecast and no last year.
2. See which moves the model can apply on its own, and which ones need a person because the step is large or the situation is off the model.
3. See a recommended rate change as a range, and see how many steps that recommendation actually moves, before approving it.

The prototype is for reviewing that workflow with Whitbread, using the Premier Inn estate as the example.

## Whitbread, Premier Inn, and Holiday Inn

Whitbread is the company. The hotels in the prototype are **Premier Inn**, including **hub by Premier Inn** and **Premier Plus**. The directory covers the United Kingdom, the Republic of Ireland, and Germany, using publicly listed Premier Inn hotels as the example estate.

**Holiday Inn is not a Whitbread brand.** Holiday Inn and Holiday Inn Express are IHG hotels. In this prototype, Holiday Inn Express appears only as a competitor, alongside Travelodge and Ibis, when a hotel is compared with the market. The system being designed prices Premier Inn. It does not price Holiday Inn.

## Strategies are words

The model still stores short codes. The screen never shows them. People see the words:

| Stored code | On screen |
|---|---|
| XV | Extreme Volume |
| V | Volume |
| VR | Volume-leaning |
| RV | Rate-leaning |
| R | Rate |
| XR | Extreme Rate |
| OFF | Off model |

Off model means the anchors were set by a person rather than by the calculated strategy. The internal label "Manual Override" stays in the data. The interface says **Off model**.

## One planning period

Overview, Workspace, Decisions, and Progress share one period control. The tabs are **Months**, **Dates**, **Seasons**, and **Trading Weeks**, on one line. A selection survives switching tabs.

Dates that fall outside the allowed window are disabled, not hidden. On Overview, Decisions, and Workspace the window runs from the story's today to the end of the following financial year. Progress can reach back into past periods, because that screen is about what already happened.

The trigger spells the selection out: **Trading Week 42**, or **Trading Weeks 42–44**. A broken run adds **(with gaps)**. The short form **TW 42** is for chart axes and week rows, not for the control itself.

The control does not explain that weeks run Friday to Thursday. That rule lives in the calendar data, not in the interface.

### Trading calendar

This is Whitbread's hospitality calendar, not "52 weeks from a start date".

- A financial year ends on the Thursday closest to the last day of February.
- Weeks run Friday to Thursday.
- Week 1 starts the Friday after the previous year-end.
- Week numbers restart at 1 each year.
- The year is labelled by the calendar years it spans, such as **2026/27**.

Seeded years: 2025/26 ended Thursday 26 February 2026. 2026/27 runs Friday 27 February 2026 to Thursday 25 February 2027 (52 weeks). 2027/28 runs Friday 26 February 2027 to Thursday 2 March 2028 (53 weeks). On the story date, Monday 14 December 2026, the current trading week is **week 42** (Friday 11 December to Thursday 17 December 2026).

In the Trading Weeks list, weeks sit under the financial year, grouped by the month the week starts in. Each row is **TW 42** with the dates, and the current and next week are tagged **This week** and **Next week**.

## Overview

### Performance

The Performance heading, **Compare with**, the planning period, and **View all in Workspace** sit on one row. Compare with and the period control are on the right, in line with that link. The link keeps its existing brand text-button style.

**Compare with** is a two-segment control, **Last year** and **Forecast**. Last year starts selected. It is the same joined segments as Price bands and the Discount model. One choice scores every comparable figure on Overview and in Workspace. The planning period stays a separate choice.

The table is one card. With Last year selected, the columns run left to right:

1. Location type
2. Revenue vs LY
3. Occupancy vs LY
4. Flex Rate vs LY
5. Net Pace vs LY
6. Pricing health
7. The row chevron

The comparison columns say **LY**, not "last year", so the headings stay narrow and Pricing health has room for its bars. Forecast retitles those four metric columns to Revenue vs Forecast, Occupancy vs forecast, Flex Rate vs forecast, and Net Pace vs forecast, and the numbers are the gap to the forecast. Pricing health does not change with the comparison. The Metrics cards on the same screen follow the same choice, and those cards can still say "last year" in full. RevPAR index stays versus the market.

Pricing health is the last column before the chevron. Its heading and bars are right-aligned, like the numbers in the metric columns, with a small key on the same line: brown **Under**, grey **In line**, blue **Over**. The four metric headings stay right-aligned with their numbers. Free space is still shared evenly across the row.

Each location type has two bars, **MW** (midweek) and **WE** (weekend), with a small gap between them. Each bar is three tiles with a hairline of the card's white between them. The percentages are shares of hotels compared with the base rate. A solid tile means the share is outside tolerance: 12% or more underpriced (`#B3600A`, white text), or 10% or more overpriced (`#2F62B3`, white text). Inside tolerance the under tile is pale apricot (`#F3D9BC`) and the over tile is pale blue (`#D3E0F5`). The middle tile is light grey (`#ECEEF1`). Each end is 3.2px per 1%, capped at 20%, so the grey middle is not to scale.

Other ways of explaining the bar were considered:

- **1D · Key bar.** The clearest. The key has the same shape, colours, and position as the bars beneath it, so people read the first bar and the rest follow. It also uses "Underpriced" and "Overpriced", which make sense on their own, where "Under" and "Over" invite "under what?" again.
- **1C · Labels per row.** The most explicit, since every row explains itself. The cost is noise: the same three words repeated on every row, and about 12px more height per row. It is a good first release, and the labels could be dropped once people have learned the chart.
- **1A · Key in the heading.** Compact, but the key is small and some distance from the bars, so the eye has to jump. It may also wrap if the column is narrow, and "Under" and "Over" bring back the referent problem. This is the key the table uses now, kept short so the bars themselves can carry the percentages.
- **1B · Tooltip.** On its own it stays hidden until someone hovers, and it does not work on touch screens, so the key stays visible. A small information icon beside the Pricing health heading opens the note. It does not open from each row. It says Pricing health is the percentage of hotels priced below, in line with, or above the base rate. Under is priced below the base rate. In line is priced at or close to the base rate. Over is priced above the base rate. MW is midweek, Monday to Friday. WE is weekend, Saturday and Sunday.

Only the delta on the metric columns is coloured. The main figure stays the default text colour. Positive is green, negative is red, flat is black.

The example mix across those deltas is about 45% behind, 5% flat, and 50% ahead, so the table does not read as uniformly healthy.

### What needs a person, and what does not

**Needs my approval** is the short queue. Event spikes use the reported name, written as the act plus "Concert" and a short location: **Fall Out Boy Concert, North London** (4–6 June), **Stray Kids Concert, Glasgow** (30 May), **U2 Concert, North London** (25 June), **Fall Out Boy Concert, Manchester** (3 June) and **Muse Concert, Hyde Park** (26 June). **Stray Kids Concert, North London** is with the commercial lead, and **Fall Out Boy Concert, Dublin** is already live under Progress. The same wording is the title on Decisions and the headline on Progress. **Auto-applied** uses the same event-spike wording, act then Concert then a short place, for example Stray Kids Concert, York. It is a table of the moves the engine made in the past 24 hours, with a note that older ones sit under Resolved by engine in Decisions.

Opening a location type in Performance shows one contradiction, under the heading **Contradiction**. The action on that row is **Build a change for N hotels**, using the hotels in the contradiction, and it is always filled when a contradiction is there. The "Also" line ends with **View the [location type] segment in Workspace**. That opens the location-type page with only that location-type checkbox ticked.

The Off model card leads with the share of hotels adjusted off the model. The hotel count, and the split into volume and rate, are secondary lines, not a second hero number.

## Workspace

The line under the portfolio name is the filter, for example **Feb 2027 · 110 hotels · United Kingdom · London**. It does not say how many hotels are behind plan, and it does not say "filtered".

**Compare with** sits on the Metrics row, in line with the Metrics heading. It is the control from Overview, and the two screens share the choice. Last year starts selected. Switching it updates the headline cards, the hotels and group table (the column title and the colour of the delta), and which comparison the chart key is scoring. The choice follows a drill from the portfolio into a segment, a group, and a hotel. It does not change the planning period.

Off model stays a share on either side. The curves keep both comparison lines. The line being scored is the heavier one in the key. On the revenue chart, the badge is the gap to last year, or the booked share of the forecast. The charts do not repeat that in a line under the heading.

Insights sits above the five metric cards and stays open. The heading is the same size as Metrics. The lightbulb sits to the right of the word Insights. A card is marked Spill or Spoil. Spill is demand sold too cheap. Spoil is rooms left empty because the rate is too high. The screen uses the mark only. The panel is two combined observations, not one card per metric.

**Metrics** is the heading over the five cards (Occupancy, Flex rate, Pace position, Revenue, Off model). Compare with sits on that same row, vertically in line with the heading.

There is no map in Workspace. The Table / Map switch and the heat map are gone. The hotel list is the way through the estate. Maps elsewhere in the product, such as the portfolio map on the logic screen, are unchanged.

### Occupancy curve

The chart is **Occupancy curve vs required**, drawn as a [line chart](https://mui.com/x/react-charts/lines/) with one point per day. The lead-in runs from 12 weeks before the stay through the end of the period. The axis runs from 0% to 120%. The key has three solid lines, in this order:

- Sellable Occupancy Required, red, through arrival
- Sellable Occupancy LY, light purple, through arrival
- Sellable Occupancy TY, dark purple, up to today, then straight down to 0% and flat to the end of the axis

The two purples are the Premier Inn pair. Required is red so it stays distinct from both. There is no fill under this year's line. There is no Flex vs fixed view, and no projected "current course" or "no change" line. Compare with decides which of the two reference lines the figures are scoring. Both lines stay on the chart. Last year makes the LY line the heavier key item. Forecast makes the required curve the heavier one.

### The other four metric charts

Flex rate and Revenue use that same frame: the title and key, the bordered plot, grey gridlines, brand and dashed strokes, and a two-line axis. The axis is the trading week, then the week-commencing date in the prototype's date style (**11 Dec**, **7 Jan**).

- **Flex rate.** Last year's actual flex rate is the connected line. Each week has a dark circle for the current position. There is no target: flex rate moves with demand. This week's rate sits above last year and above the weeks ahead.
- **Revenue.** Three series: Revenue vs forecast, Revenue vs last year, and Booked revenue with the booked share (for example 83%) on the series.
- **Pace.** A waterfall of revenue pace across the slots in the planning period, green when the slot is up and red when it is down, with a black total. Changing the planning period changes the slots and the total. Under it, pace by location type is a horizontal bar.
- **Off model.** Two separate plots, not one drawing. The top is risk against days to stay: higher leans towards rate, lower leans towards volume, with a dashed line where the hotel is on the model. The line dips into volume, spikes into rate, then runs flat into the stay. Under that, Contradictions is its own stacked bar for each day, in the Overview pricing-health colours: overpriced, priced correctly, underpriced. The bars are not joined to the risk line.

The Revenue vs forecast table no longer has a rate-vs-forecast row. Position is a number, such as −0.4%. There is no On track tag in that table.

The hotels list under the metric charts has no Position column. Ahead, on track, and behind are the colour of the delta. That column is **vs last year** or **vs forecast**, matching Compare with, and the label stays on one line.

Flex rate drills into Price bands and the Discount model. There is no Price anchors tab.

### Pace by channel

Pace vs last year shows how far each channel's share of rooms has moved since last year, in percentage points. It is the channel's share of rooms this year minus its share last year for the same period: for Booking.com, 10.0% − 12.6% = −2.6 pts. The table shows both shares side by side, so the subtraction can be read straight across and nothing has to be taken on trust. Channels sit in three groups (Direct, OTAs, and Other), and each group row follows the same rule. Its share is the sum of its channels' shares, and its pace is its share this year minus its share last year, which also equals the sum of its channels' pace (OTAs: −2.6 + −1.8 + 1.1 = −3.3 pts). Because shares of all rooms total 100% in both years, pace across all channels nets to zero: whatever one group loses, another gains. That is why a group can fall while one of its channels rises, as TMC does within Other, and why pace is in points, not percent: it measures a shift in the mix of rooms, not growth in room nights. A positive figure means the channel takes a larger share of rooms than last year, and a negative figure a smaller share. It does not by itself say whether the channel sold more or fewer rooms, because the total can change too. Figures are rounded to one decimal place, so a group can differ from the sum of its displayed channels by 0.1 pts.

TMC is a travel management company. It sits under Other, with Groups and Offline, not under OTAs. The columns are Channel, Share of rooms LY, Share of rooms TY, and Pace vs LY. There is no Position column. Falling, holding, and gaining are the colour of the pace figure: negative, flat, and positive. The rows are ordered by share of rooms this year, largest first, within each group and across the three groups. The column stays Pace vs LY when Compare with is Forecast, because the figure is a shift in mix against last year, not against the forecast.

## Decisions

The recommendation is a rate-range chart, titled **Rate range, today → recommendation**. Each night has a grey Today bar and a green Recommendation bar. A tick marks the mid rate of each bar.

The words stay **Dial up by 3 steps** (or dial down, hold, or off sale). The right-hand lines — the step phrase, the £ range, and the mid — have space between them so they do not read as one block.

The diagram shows the steps, not only the before and after ranges. Between the two bars, a rail runs from today's mid rate to the recommended mid. Each dial step is a numbered mark along that rail. Three steps are marks 1, 2, and 3, and the last mark sits on the recommended mid. One step is a single mark. The count on the chart is the same count as the phrase.

Friday and Saturday on the Wembley example take the full move. Sunday takes one step, because that night is held back.

**What to expect** uses the same chart frame as the Workspace curves. Occupancy is the vertical axis, from 0% to 100%. Weeks to arrival are the horizontal axis, ending at Arrival. The forecast is the dashed line. On the books is the brand line up to today, and that same line continues as the path if the rate is approved. The lighter line from today is if the rate is held. There is no paragraph under the chart.

## Progress

Progress uses the same period control. Past periods stay selectable there.

## What this document is not

Thresholds for the Insights rules are still a draft and live in `docs/insight-rules.md`. Those rules were not changed by this design pass. The trading-week arithmetic lives in `src/tradingCalendar.ts`.
