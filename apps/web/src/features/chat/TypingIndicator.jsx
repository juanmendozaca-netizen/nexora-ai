import { Avatar } from '../../components/Avatar.jsx';
import './chat.css';

export function TypingIndicator() {
  return (
    <div
      className="nx-message nx-message--assistant"
      role="status"
      aria-live="polite"
      aria-label="NEXORA AI está escribiendo una respuesta"
    >
      <Avatar role="assistant" />
      <div className="nx-message__content-wrap">
        <div className="nx-message__meta">
          <span className="nx-message__author">NEXORA AI</span>
        </div>
        <div className="nx-message__bubble nx-typing">
          <span className="nx-typing__dot" />
          <span className="nx-typing__dot" />
          <span className="nx-typing__dot" />
          <span className="nx-typing__label">Escribiendo...</span>
        </div>
      </div>
    </div>
  );
}
