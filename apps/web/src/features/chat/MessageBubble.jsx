import { Avatar } from '../../components/Avatar.jsx';
import './chat.css';

function formatTime(isoString) {
  try {
    return new Intl.DateTimeFormat('es', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return '';
  }
}

function getUniqueSourceLabels(sources = []) {
  const seen = new Set();
  const labels = [];

  for (const item of sources) {
    const label = item.title || item.source;
    if (label && !seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }

  return labels;
}

export function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  const ragSources = !isUser
    ? getUniqueSourceLabels(message.metadata?.rag?.sources)
    : [];
  const usedOrderTool = !isUser
    ? Boolean(
        message.metadata?.tools?.some(
          (tool) => tool.name === 'get_order_status' && tool.ok,
        ),
      )
    : false;

  return (
    <div
      className={`nx-message ${isUser ? 'nx-message--user' : 'nx-message--assistant'}`}
    >
      <Avatar role={message.role} />
      <div className="nx-message__content-wrap">
        <div className="nx-message__meta">
          <span className="nx-message__author">
            {isUser ? 'Tú' : 'NEXORA AI'}
          </span>
          <time className="nx-message__time" dateTime={message.createdAt}>
            {formatTime(message.createdAt)}
          </time>
        </div>
        <div className="nx-message__bubble">{message.content}</div>
        {(ragSources.length > 0 || usedOrderTool) && (
          <div className="nx-message__tags" aria-label="Fuentes utilizadas">
            {usedOrderTool && (
              <span className="nx-context-tag nx-context-tag--tool">
                Pedido verificado (MySQL)
              </span>
            )}
            {ragSources.map((label) => (
              <span key={label} className="nx-context-tag">
                Fuente: {label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
