import Maintenance from './Maintenance'
import Reliability from './Reliability'

// One page for the plant's engineers: machine diagnostics, then repair decisions and scheduling.
export default function Engineer({ theme, onNotify }) {
  return <div className="role-view engineer">
    <Reliability theme={theme}/>
    <Maintenance onNotify={onNotify}/>
  </div>
}
