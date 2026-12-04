import { useState, useEffect } from 'react'
import { loadTerritory, GUJARAT_DISTRICTS } from '../../territoryData'

// District for the Territory map: blank = taken from PM Surya Ghar portal data.
export function DistrictField({ client, value, onChange }) {
  const [territory, setTerritory] = useState(null)
  // Load after the lead's own data (numbers, history) so it never competes with them
  useEffect(() => {
    const t = setTimeout(() => { loadTerritory().then(setTerritory).catch(() => {}) }, 1200)
    return () => clearTimeout(t)
  }, [])
  const auto = territory?.districtOf?.[client.id]?.how === 'portal' ? territory.districtOf[client.id].district : null
  return (
    <div className="field-row">
      <div className="field">
        <label>District</label>
        <select value={value} onChange={e => onChange(e.target.value)}>
          <option value="">{auto ? `${auto} (from portal)` : 'Not set'}</option>
          {GUJARAT_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <div className="field" />
    </div>
  )
}
