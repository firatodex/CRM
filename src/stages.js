// color = dots and fills (hex, because the lead header adds an alpha suffix); text = readable on white
// Pipeline stages shown on the Kanban board
export const PIPELINE_STAGES = [
  { key: 'lead',      label: 'Lead',          color: '#8593AB', text: '#56627A' },
  { key: 'contacted', label: 'Contacted',      color: '#1B57D3', text: '#1B57D3' },
  { key: 'proposal',  label: 'Proposal sent',  color: '#FA8B0F', text: '#A85200' },
]
// Terminal stages (shown in detail modal dropdown, NOT on the board)
export const TERMINAL_STAGES = [
  { key: 'active',    label: 'Active client',  color: '#1E9E4F', text: '#157F3D' },
  { key: 'dead',      label: 'Dead lead',      color: '#C42B2B', text: '#C42B2B' },
]
// All stages combined (for dropdowns)
export const ALL_STAGES = [...PIPELINE_STAGES, ...TERMINAL_STAGES]
// Lead temperature options
export const TEMPERATURES = [
  { key: 'hot',  label: 'Hot',  color: '#C42B2B', text: '#B32424', emoji: '🔥' },
  { key: 'warm', label: 'Warm', color: '#FA8B0F', text: '#A85200', emoji: '🌤' },
  { key: 'cold', label: 'Cold', color: '#1B57D3', text: '#1B57D3', emoji: '❄️' },
]
// Lead source options
export const SOURCES = [
  'Cold call',
  'Referral',
  'JustDial',
  'IndiaMart',
  'LinkedIn',
  'Walk-in',
  'WhatsApp',
  'Website',
  'AKRSP cohort',
  'PM Surya Ghar',
  'Other',
]
// Task types — independent of pipeline stage. A lead can have a task
// without changing where it sits in the funnel.
export const TASK_TYPES = [
  { key: 'demo',      label: 'Demo',           emoji: '🖥️' },
  { key: 'proposal',  label: 'Send proposal',  emoji: '📄' },
  { key: 'reminder',  label: 'Send reminder',  emoji: '🔔' },
  { key: 'call',      label: 'Follow-up call', emoji: '📞' },
  { key: 'custom',    label: 'Custom',         emoji: '✅' },
]

/** Task type entry for a key (falls back to the last type, "Other"). */
export function taskTypeInfo(type) {
  return TASK_TYPES.find(t => t.key === type) || TASK_TYPES[TASK_TYPES.length - 1]
}
