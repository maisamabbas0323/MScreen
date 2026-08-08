import { useToasts } from '../stores/toasts'
import { Icon } from './icons'

export function Toasts(): React.ReactElement {
  const toasts = useToasts((state) => state.toasts)
  const dismiss = useToasts((state) => state.dismiss)

  return (
    <div className="toasts" role="region" aria-label="Notifications">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast--${toast.kind}`} role="status">
          <span className="toast__icon">
            {toast.kind === 'error' ? (
              <Icon name="close" size={15} />
            ) : toast.kind === 'success' ? (
              <Icon name="check" size={15} />
            ) : (
              <Icon name="info" size={15} />
            )}
          </span>
          <span>{toast.text}</span>
          <button
            type="button"
            className="icon-btn toast__close"
            aria-label="Dismiss"
            onClick={() => dismiss(toast.id)}
          >
            <Icon name="close" size={13} />
          </button>
        </div>
      ))}
    </div>
  )
}
