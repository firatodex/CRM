import { describe, it, expect } from 'vitest'
import { addDays, localDateStr, formatDisplayDate, daysFromToday, todayStr } from '../src/utils'
import { taskTypeInfo, TASK_TYPES } from '../src/stages'

describe('shared date helpers (IST)', () => {
  it('localDateStr uses the local date, not UTC', () => {
    // 00:30 IST on 5 Dec is still 4 Dec in UTC
    expect(localDateStr(new Date('2026-12-04T19:00:00Z'))).toBe('2026-12-05')
  })
  it('addDays crosses month/year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-12-04', -4)).toBe('2026-11-30')
  })
  it('daysFromToday(0) is today', () => {
    expect(daysFromToday(0)).toBe(todayStr())
  })
  it('formatDisplayDate', () => {
    expect(formatDisplayDate('2026-12-04')).toBe('4 Dec 2026')
    expect(formatDisplayDate(null)).toBe('—')
  })
  it('taskTypeInfo falls back to the last type', () => {
    expect(taskTypeInfo(TASK_TYPES[0].key)).toBe(TASK_TYPES[0])
    expect(taskTypeInfo('nope')).toBe(TASK_TYPES[TASK_TYPES.length - 1])
  })
})
