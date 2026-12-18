// One-tap switch beside the call log. Afzal ticks it whenever a call moves the deal
// forward, so the four cases that count are written on it.
export function ProgressToggle({ on, onToggle }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onToggle}
      className={`progress-toggle ${on ? 'progress-toggle-on' : ''}`}>
      <span className="progress-track" aria-hidden="true"><span className="progress-knob" /></span>
      <span className="progress-text">
        <span className="progress-title">Progress</span>
        <span className="progress-hint">Demo or meeting booked · owner’s number · agreed “send details” · price discussed</span>
      </span>
    </button>
  )
}
