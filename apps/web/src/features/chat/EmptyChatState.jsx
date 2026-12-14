import { SparklesIcon } from '../../components/Icons.jsx';
import { SUGGESTED_PROMPTS } from '../../services/storeCatalog.js';
import './chat.css';

export function EmptyChatState({ onSelectPrompt, disabled = false }) {
  return (
    <div className="nx-chat-empty">
      <div className="nx-chat-empty__icon" aria-hidden="true">
        <SparklesIcon size={24} />
      </div>
      <h3 className="nx-chat-empty__title">¿En qué podemos ayudarte hoy?</h3>
      <p className="nx-chat-empty__description">
        Consulta sobre productos del catálogo, tiempos de envío, devoluciones,
        garantías o el estado de tu pedido.
      </p>

      <div className="nx-chat-empty__suggestions" aria-label="Consultas sugeridas">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="nx-suggestion-chip"
            disabled={disabled}
            onClick={() => onSelectPrompt(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
