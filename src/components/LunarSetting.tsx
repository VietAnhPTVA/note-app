import { useId } from 'react'
import { useLunar } from '../hooks/useLunar'
import { setLunarShown } from '../lib/lunar-setting'

export function LunarSetting() {
  const hintId = useId()

  return (
    <div className="card">
      <div className="setting">
        <div>
          <h2>Hiện ngày âm lịch</h2>
          <p className="hint" id={hintId}>
            Ở trang Ngày và lịch Tháng, chỉ trên thiết bị này.
          </p>
        </div>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          aria-label="Hiện ngày âm lịch"
          aria-describedby={hintId}
          checked={useLunar()}
          onChange={(event) => setLunarShown(event.target.checked)}
        />
      </div>
    </div>
  )
}
