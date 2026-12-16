import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { countdownThresholds } from './config.ts'
import { daysBetween, formatDay, loadChange, nextTracking, pillFor, selectHeader, stayFromLabel, weekdayName, type ProgressChange, type ProgressEvent, type ProgressStatus } from './header.ts'

const today = '2026-12-16'

function event(partial: Partial<ProgressEvent> & Pick<ProgressEvent, 'type'>): ProgressEvent {
  return { id: partial.type, at: '2026-12-14T08:40:00+00:00', actorType: 'system', actorName: 'System', hasTime: true, ...partial }
}

function change(partial: Partial<ProgressChange> = {}): ProgressChange {
  return {
    id: 'wembley',
    hotelId: 'London Wembley Park',
    hotelName: 'London Wembley Park',
    location: 'London',
    headline: 'Event announcement at Wembley Stadium: concert series added',
    strategyFrom: 'Volume-leaning',
    strategyTo: 'Extreme Rate',
    direction: 'up',
    rateChangePct: 22,
    stayStart: '2026-12-18',
    stayEnd: '2026-12-20',
    deadline: '2026-12-18',
    status: 'awaiting_approval',
    tracking: false,
    events: [event({ type: 'suggested' })],
    pmName: 'Priya Shah',
    clName: 'Alex Whitfield',
    pmRequired: true,
    clRequired: true,
    pendingRole: 'pm',
    ...partial,
  }
}

describe('countdown', () => {
  const deadline = (days: number) => {
    const [y, m, d] = today.split('-').map(Number)
    const dt = new Date(Date.UTC(y, m - 1, d + days))
    return dt.toISOString().slice(0, 10)
  }

  for (const days of [47, 8]) {
    it(`uses a neutral pill at ${days} days`, () => {
      const pill = pillFor(days, 'awaiting_approval')
      assert.equal(pill?.variant, 'neutral')
      assert.equal(pill?.text, `${days} days left`)
      assert.ok(days >= countdownThresholds.neutralFrom)
    })
  }

  for (const days of [7, 3]) {
    it(`uses a soft pill at ${days} days`, () => {
      assert.equal(pillFor(days, 'awaiting_approval')?.variant, 'soft')
      assert.equal(pillFor(days, 'being_processed')?.text, `${days} days left`)
    })
  }

  it('uses an urgent pill at 2 days and on the due date', () => {
    assert.equal(pillFor(2, 'awaiting_approval')?.variant, 'urgent')
    assert.equal(pillFor(2, 'awaiting_approval')?.icon, 'alarm')
    assert.equal(pillFor(0, 'awaiting_approval')?.text, 'Due today')
    assert.equal(pillFor(0, 'awaiting_approval')?.variant, 'urgent')
  })

  it('says 1 day left', () => {
    assert.equal(pillFor(1, 'awaiting_approval')?.text, '1 day left')
  })

  it('is overdue at -1 day', () => {
    const pill = pillFor(-1, 'awaiting_approval')
    assert.equal(pill?.variant, 'overdue')
    assert.equal(pill?.text, 'Overdue by 1 day')
    assert.equal(pill?.icon, 'warning')
  })

  it('hides the pill once the change is live, ended or rejected', () => {
    for (const status of ['live', 'ended', 'rejected'] as ProgressStatus[]) {
      assert.equal(pillFor(2, status), null)
      assert.equal(selectHeader(change({ status, pendingRole: null }), today).pill, null)
      assert.equal(selectHeader(change({ status, pendingRole: null }), today).deadlineVisible, false)
    }
  })

  it('changes the pill when the date rolls past midnight', () => {
    const before = selectHeader(change({ deadline: deadline(3) }), today)
    const after = selectHeader(change({ deadline: deadline(3) }), deadline(1))
    assert.equal(before.daysLeft, 3)
    assert.equal(before.pill?.variant, 'soft')
    assert.equal(after.daysLeft, 2)
    assert.equal(after.pill?.variant, 'urgent')
    assert.equal(after.pill?.text, '2 days left')
  })

  it('gives a 100-night stay the same pill as a 3-night stay with the same deadline', () => {
    const short = selectHeader(change(), today)
    const long = selectHeader(change({ stayStart: '2027-02-01', stayEnd: '2027-05-11', deadline: '2026-12-18' }), today)
    assert.equal(short.stayLabel, 'Fri 18 – Sun 20 Dec, 3 nights')
    assert.equal(long.stayLabel, 'Mon 1 Feb 2027 – Tue 11 May 2027, 100 nights')
    assert.equal(long.pill?.text, short.pill?.text)
    assert.equal(long.pill?.variant, short.pill?.variant)
    assert.equal(long.daysLeft, 2)
  })

  it('assigns a year when reading a stored stay, including a date in the next year', () => {
    assert.deepEqual(stayFromLabel('Fri 18 – Sun 20 Dec', today), { start: '2026-12-18', end: '2026-12-20' })
    assert.deepEqual(stayFromLabel('Wed 30 Dec – Fri 1 Jan', today), { start: '2026-12-30', end: '2027-01-01' })
    assert.equal(weekdayName('2027-01-01'), 'Fri')
  })

  it('reads a February planning stay as 2027, so it is not hundreds of days overdue', () => {
    assert.deepEqual(stayFromLabel('1 Feb – 7 Feb, 7 nights', '2026-12-14'), { start: '2027-02-01', end: '2027-02-07' })
    const view = selectHeader(change({
      stayStart: '2027-02-01', stayEnd: '2027-02-07', deadline: '2027-02-01',
      status: 'being_processed', pendingRole: null,
    }), today)
    assert.equal(view.stayLabel, 'Mon 1 – Sun 7 Feb 2027, 7 nights')
    assert.equal(view.daysLeft, 47)
    assert.equal(view.pill?.variant, 'neutral')
    assert.equal(view.deadlineText, 'Live by Mon 1 Feb 2027')
  })

  it('names weekdays from the full date, including next year', () => {
    assert.equal(weekdayName('2027-02-01'), 'Mon')
    assert.equal(formatDay('2027-02-01', today), 'Mon 1 Feb 2027')
    assert.equal(formatDay('2026-12-18', today), 'Fri 18 Dec')
    assert.equal(daysBetween('2026-12-16', '2027-02-01'), 47)
  })
})

describe('stepper', () => {
  it('describes each status', () => {
    const awaiting = selectHeader(change(), today)
    assert.equal(awaiting.currentStepIndex, 1)
    assert.deepEqual(awaiting.steps.map((s) => s.state), ['done', 'current', 'upcoming', 'upcoming', 'upcoming'])
    assert.equal(awaiting.steps[0].subline, 'System')
    assert.equal(awaiting.steps[1].subline, 'Next: Priya Shah')
    assert.equal(awaiting.steps[2].subline, 'Next: Alex Whitfield')
    assert.equal(awaiting.chip.variant, 'awaiting_approval')
    assert.equal(awaiting.summary, 'Push rate, from Volume-leaning to Extreme Rate')
    assert.equal(awaiting.rateLabel, '+22% rate change')
    assert.equal(awaiting.deadlineText, 'Live by Fri 18 Dec')
    assert.equal(awaiting.pill?.text, '2 days left')
    assert.equal(awaiting.pill?.variant, 'urgent')

    const lead = selectHeader(change({
      pendingRole: 'cl',
      events: [event({ type: 'suggested' }), event({ type: 'pm_approved', actorType: 'person', actorName: 'Priya Shah', hasTime: true })],
    }), today)
    assert.equal(lead.steps[1].state, 'done')
    assert.equal(lead.steps[2].state, 'current')

    const processing = selectHeader(change({ status: 'being_processed', pendingRole: null, events: [event({ type: 'suggested' }), event({ type: 'uploaded', actorName: 'Pricing Ops' })] }), today)
    assert.deepEqual(processing.steps.map((s) => s.state), ['done', 'done', 'done', 'current', 'upcoming'])
    assert.equal(processing.chip.variant, 'being_processed')
    assert.equal(processing.pill?.text, '2 days left')

    const live = selectHeader(change({ status: 'live', pendingRole: null, liveSince: '2026-12-14', events: [event({ type: 'suggested' }), event({ type: 'live', at: '2026-12-14T00:00:00+00:00', hasTime: false })] }), today)
    assert.equal(live.steps[4].state, 'done')
    assert.equal(live.steps[4].subline, 'Live since Mon 14 Dec')
    assert.equal(live.chip.variant, 'live')

    const ended = selectHeader(change({ status: 'ended', pendingRole: null, endedOn: '2026-12-20' }), today)
    assert.equal(ended.steps[4].subline, 'Ended Sun 20 Dec')
    assert.equal(ended.chip.variant, 'ended')

    const skipped = selectHeader(change({ clRequired: false }), today)
    assert.equal(skipped.steps[2].state, 'skipped')
    assert.equal(skipped.steps[2].subline, 'Not required')

    const rejected = selectHeader(change({ status: 'rejected', pendingRole: 'pm', rejectedBy: 'Priya Shah', events: [event({ type: 'suggested' }), event({ type: 'rejected', actorName: 'Priya Shah' })] }), today)
    assert.equal(rejected.steps[1].state, 'rejected')
    assert.equal(rejected.steps[1].subline, 'Rejected by Priya Shah')
    assert.equal(rejected.chip.variant, 'rejected')
  })

  it('falls back to status when events disagree', () => {
    const warnings: unknown[][] = []
    const orig = console.warn
    console.warn = (...args: unknown[]) => { warnings.push(args) }
    try {
      const view = selectHeader(change({ events: [event({ type: 'suggested' }), event({ type: 'live', actorName: 'ATE' })] }), today)
      assert.equal(view.steps[1].state, 'current')
      assert.equal(view.steps[4].state, 'upcoming')
      assert.match(view.warning ?? '', /awaiting_approval/)
      assert.equal(warnings.length, 1)
    } finally {
      console.warn = orig
    }
  })
})

describe('loading', () => {
  it('ends in an error with Retry when the load does not settle', async () => {
    const result = await loadChange(() => new Promise(() => {}), 20)
    assert.equal(result.kind, 'error')
    if (result.kind === 'error') assert.equal(result.retry, true)
  })

  it('returns data and an empty state', async () => {
    const data = await loadChange(async () => change(), 200)
    assert.equal(data.kind, 'data')
    const empty = await loadChange(async () => null, 200)
    assert.equal(empty.kind, 'empty')
  })
})

describe('tracking', () => {
  it('rolls back when the update fails', () => {
    assert.deepEqual(nextTracking(false, true), { tracking: true, error: '' })
    assert.deepEqual(nextTracking(false, false), { tracking: false, error: 'Could not update tracking. Try again.' })
  })
})
