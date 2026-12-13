const labels = {
  normal: 'TaktiQ — დანადგარები ნორმაშია',
  warning: 'TaktiQ — გაფრთხილება',
  critical: 'TaktiQ — კრიტიკული განგაში',
}

// The TaktiQ mark as a live meter: the bars sway slowly while the machines run normally,
// faster on a warning, and fast and red during an alarm.
export default function Logo({ level = 'normal', size = 'small' }) {
  return <span className={'live-logo ' + size + ' ' + level} role="img" aria-label={labels[level]}>
    <i/><i/><i/><i/><i/>
  </span>
}
