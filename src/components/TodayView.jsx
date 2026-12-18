import { useState } from 'react'
import { PIPELINE_STAGES } from '../stages'
import ClientCard from './ClientCard'
import { todayStr } from '../utils'

// Priority score within a column — higher = shown first
function priorityScore(client) {
  const today = todayStr()
  let score = 0

  if (client.next_action_due) {
    const diff = Math.round(
      (new Date(client.next_action_due + 'T00:00:00') - new Date(today + 'T00:00:00')) / 86400000
    )

    if (diff < 0) {
      const dayScore = 10000000 + Math.abs(diff) * 10000
      if (client.next_action_time) {
        const [hh, mm] = client.next_action_time.split(':').map(Number)
        score = dayScore + (1440 - (hh * 60 + mm)) * 5
      } else {
        score = dayScore
      }
    } else if (diff === 0) {
      if (client.next_action_time) {
        const [hh, mm] = client.next_action_time.split(':').map(Number)
        score = 1000000 + (1440 - (hh * 60 + mm)) * 5
      } else {
        score = 500000
      }
    }
  }

  if (client.temperature === 'hot')  score += 2
  if (client.temperature === 'warm') score += 1

  return score
}

function TodayColumn({ stage, clients, activity, onCardClick, draggedClient, onDragStart, onDrop }) {
  const [dragOver, setDragOver] = useState(false)
  const isDragTarget = !!draggedClient && draggedClient.stage !== stage.key

  return (
    <div
      className={`column ${dragOver ? 'column-drag-over' : ''}`}
      style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
      onDragOver={e => { e.preventDefault(); if (isDragTarget) setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={() => { setDragOver(false); onDrop(stage.key) }}
    >
      <div className="column-header">
        <span className="column-title">
          <span className="stage-dot" style={{ background: stage.color }} />
          {stage.label}
        </span>
        <span className="column-count">{clients.length}</span>
      </div>
      <div className="cards" style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
        {clients.length === 0
          ? <div className="empty-col">{dragOver ? 'Drop here' : 'Nothing due here'}</div>
          : clients.map(c => (
              <ClientCard
                key={c.id}
                client={c}
                installs={activity?.[c.id]}
                onClick={onCardClick}
                onDragStart={onDragStart}
              />
            ))
        }
      </div>
    </div>
  )
}

export default function TodayView({
  clients,
  deals = [],
  payments = [],
  activity,
  onCardClick,
  onDragStart,
  draggedClient,
  onDrop,
  onPaymentReminderDone,
}) {
  const today = todayStr()

  const pipeline = clients.filter(c => !['active', 'dead'].includes(c.stage))
  const dueLeads = pipeline.filter(c => c.next_action_due && c.next_action_due <= today)

  const columns = PIPELINE_STAGES.map(stage => ({
    ...stage,
    clients: dueLeads
      .filter(c => c.stage === stage.key)
      .sort((a, b) => priorityScore(b) - priorityScore(a)),
  }))

  const totalDue = dueLeads.length
  const overdueCount = dueLeads.filter(c => c.next_action_due < today).length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="today-header">
        <h1>Today</h1>
        {totalDue > 0
          ? <>
              <span className="today-count">{totalDue} lead{totalDue === 1 ? '' : 's'} to call</span>
              {overdueCount > 0 && <span className="due-chip overdue">{overdueCount} overdue</span>}
            </>
          : <span className="due-chip done">✓ Pipeline caught up</span>
        }
        <span className="today-note">Most urgent first in each stage</span>
      </div>

      <div className="board" style={{ flex: 1 }}>
        {columns.map(col => (
          <TodayColumn
            key={col.key}
            stage={col}
            clients={col.clients}
            activity={activity}
            onCardClick={onCardClick}
            onDragStart={onDragStart}
            onDrop={onDrop || (() => {})}
            draggedClient={draggedClient}
          />
        ))}
      </div>
    </div>
  )
}
