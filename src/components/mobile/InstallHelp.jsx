import Sheet from './Sheet'
import { browserKind } from '../../hooks/useInstallApp'

const STEPS = {
  brave: ['Tap ⋮ at the bottom right of Brave', 'Tap “Add to Home screen”', 'Tap Install'],
  chrome: ['Tap ⋮ at the top right of Chrome', 'Tap “Install app” (or “Add to Home screen”)', 'Tap Install'],
  samsung: ['Tap ☰ at the bottom right', 'Tap “Add page to” → “Home screen”', 'Tap Add'],
  ios: ['Open this page in Safari', 'Tap the Share button (square with an arrow)', 'Tap “Add to Home Screen”, then Add'],
}

/** Shown when the browser doesn't offer a one-tap install. */
export default function InstallHelp({ open, onClose }) {
  const steps = STEPS[browserKind()]
  return (
    <Sheet open={open} title="Install the app" onClose={onClose}>
      <ol className="m-steps">{steps.map(s => <li key={s}>{s}</li>)}</ol>
      <p className="m-hint">Dyzen Solar then opens from your home screen like any app, and stays signed in.</p>
    </Sheet>
  )
}
