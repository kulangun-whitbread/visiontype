# RMS Visiontype — design notes

These notes describe the prototype and the design decisions made while shaping it. Figures on screen are example data. The story clock is Monday 14 December 2026.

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
2. Revenue vs last year
3. Occupancy vs last year
4. Flex Rate vs LY
5. Net Pace vs LY
6. Pricing health
7. The row chevron

Forecast retitles those four metric columns to Revenue vs Forecast, Occupancy vs forecast, Flex Rate vs forecast, and Net Pace vs forecast, and the numbers are the gap to the forecast. Pricing health does not change. The Metrics cards on the same screen follow the same choice. RevPAR index stays versus the market.

Pricing health is the last column before the chevron. Its heading stays left-aligned. The four metric headings stay right-aligned with their numbers. Free space is still shared evenly across the row, which is the spacing that was already working.

Pricing health is two bars in each row, hotels then site nights, with no visible captions. The grey track has a rose cap for the share priced under the recommended forecast and an amber cap for the share priced over. The words take their colour from the size of the share: quiet grey when it is small, amber when it is worth a look, red when it is large. Only the delta on the metric columns is coloured. The main figure stays the default text colour. Positive is green, negative is red, flat is black.

The example mix across those deltas is about 45% behind, 5% flat, and 50% ahead, so the table does not read as uniformly healthy.

### What needs a person, and what does not

**Needs my approval** is the short queue. The storm-forecast and competitor-closure examples are not in it. Two coastal events are, so that location type has something to decide: **Burning the Clocks on Brighton seafront** (Brighton Seafront, 20–21 December) and **New Year fireworks on Newquay harbour** (Newquay Seafront, 30 December–1 January). With the NEC, Hogmanay and Wembley items, the pricing manager's queue is five. **Auto-applied** is a table of the moves the engine made in the past 24 hours, with a note that older ones sit under Resolved by engine in Decisions.

The Off model card leads with the share of hotels adjusted off the model. The hotel count, and the split into volume and rate, are secondary lines, not a second hero number.

## Workspace

The line under the portfolio name is the filter, for example **Feb 2027 · 110 hotels · United Kingdom · London**. It does not say how many hotels are behind plan, and it does not say "filtered".

**Compare with** sits on that same row, lined up with the view title (**My portfolio**, a selected group, or a hotel). It is the control from Overview, and the two screens share the choice. Last year starts selected. Switching it updates the headline cards, the hotels and group table (the column title and the colour of the delta), and which comparison the chart key is scoring. The choice follows a drill from the portfolio into a segment, a group, and a hotel. It does not change the planning period.

Off model stays a share on either side. The curves keep both comparison lines. The line being scored is the heavier one in the key, and the chart note names it. On the revenue chart, the badge is the gap to last year, or the booked share of the forecast.

Insights is one accordion, closed until opened. The lightbulb sits to the right of the word Insights. The panel is two combined observations, not one card per metric.

There is no map in Workspace. The Table / Map switch and the heat map are gone. The hotel list is the way through the estate. Maps elsewhere in the product, such as the portfolio map on the logic screen, are unchanged.

### Occupancy curve

The chart is **Occupancy curve vs required**. The key has three lines, in this order:

- Sellable Occupancy Required, dashed grey, through arrival
- Sellable Occupancy LY, solid light brand, through arrival
- Sellable Occupancy TY, solid brand, up to today

There is no Flex vs fixed view, and no projected "current course" or "no change" line. The lead-in, the today marker, and the area under this year's line stay as they were. Compare with decides which of the two reference lines the figures are scoring. Both lines stay on the chart. Last year makes the LY line the heavier key item. Forecast makes the required curve the heavier one.

### The other four metric charts

Flex rate, Pace, Revenue, and Off model use that same frame: the title and key, the bordered plot, grey gridlines, brand and dashed strokes, and a two-line axis. The axis is the trading week, then the week-commencing date in the prototype's date style (**11 Dec**, **7 Jan**).

- **Flex rate.** Last year's actual flex rate is the connected line. Each week has a dark circle for the current position and a light circle for the target.
- **Revenue.** Three series: Revenue vs forecast, Revenue vs last year, and Booked revenue with the booked share (for example 83%) on the series.
- **Pace.** This year, last year, and the required pace.
- **Off model.** The share adjusted off the model, split into volume and rate.

The Revenue vs forecast table no longer has a rate-vs-forecast row. Position is a number, such as −0.4%. There is no On track tag in that table.

The hotels list under the metric charts has no Position column. Ahead, on track, and behind are the colour of the delta. That column is **vs last year** or **vs forecast**, matching Compare with, and the label stays on one line.

Flex rate drills into Price bands and the Discount model. There is no Price anchors tab.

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
