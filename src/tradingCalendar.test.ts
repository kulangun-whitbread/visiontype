import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { TRADING_YEARS, weekOn, weeksForYears } from './tradingCalendar.ts'

const years = TRADING_YEARS
const weeks = weeksForYears(years, '2026-12-15')

describe('trading calendar', () => {
  it('treats Tue 15 Dec 2026 as trading week 42', () => {
    const week = weekOn('2026-12-15', years)
    assert.ok(week)
    assert.equal(week.week, 42)
    assert.equal(week.year, '2026/27')
    assert.equal(week.start, '2026-12-11')
    assert.equal(week.end, '2026-12-17')
    assert.equal(week.range, '11 Dec – 17 Dec')
  })

  it('ends week 52 of 2026/27 on Thu 25 Feb 2027', () => {
    const week = weeks.find((w) => w.year === '2026/27' && w.week === 52)
    assert.ok(week)
    assert.equal(week.end, '2027-02-25')
    assert.equal(years.find((y) => y.label === '2026/27')?.weeks, 52)
  })

  it('gives 2027/28 a week 53 running Fri 25 Feb to Thu 2 Mar 2028', () => {
    const year = years.find((y) => y.label === '2027/28')
    assert.equal(year?.weeks, 53)
    assert.equal(year?.start, '2027-02-26')
    assert.equal(year?.end, '2028-03-02')
    const week = weeks.find((w) => w.year === '2027/28' && w.week === 53)
    assert.ok(week)
    assert.equal(week.start, '2028-02-25')
    assert.equal(week.end, '2028-03-02')
  })
})
