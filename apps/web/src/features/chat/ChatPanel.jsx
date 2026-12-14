import { Avatar } from '../../components/Avatar.jsx';
import { Button } from '../../components/Button.jsx';
import { CloseIcon, TrashIcon } from '../../components/Icons.jsx';
import { DEMO_CUSTOMER_PROFILES } from '../../services/storeCatalog.js';
import { ChatInput } from './ChatInput.jsx';
import { EmptyChatState } from './EmptyChatState.jsx';
import { MessageList } from './MessageList.jsx';
import './chat.css';

export function ChatPanel({
  messages,
  isLoading,
  isHydrating = false,
  error,
  customerId,
  onSelectCustomer,
  onSendMessage,
  onClearConversation,
  onCloseMobile,
}) {
  const hasMessages = messages.length > 0;
  const activeProfile =
    DEMO_CUSTOMER_PROFILES.find((profile) => profile.id === customerId) ??
    DEMO_CUSTOMER_PROFILES[0];

  const handleCustomerChange = (event) => {
    const rawValue = event.target.value;
    onSelectCustomer?.(rawValue === '' ? null : Number(rawValue));
  };

  return (
    <section className="nx-chat-panel" aria-label="Asistente virtual NEXORA AI">
      <header className="nx-chat-panel__header">
        <div className="nx-chat-panel__identity">
          <Avatar role="assistant" />
          <div>
            <h2 className="nx-chat-panel__title">NEXORA AI</h2>
            <p className="nx-chat-panel__status">
              <span className="nx-status-dot" aria-hidden="true" />
              Asistente virtual conectado
            </p>
          </div>
        </div>

        <div className="nx-chat-panel__controls">
          {hasMessages && (
            <Button
              variant="icon"
              size="sm"
              onClick={onClearConversation}
              disabled={isLoading}
              title="Nueva conversación"
              aria-label="Nueva conversación"
            >
              <TrashIcon size={16} />
            </Button>
          )}
          {onCloseMobile && (
            <Button
              variant="icon"
              size="sm"
              className="nx-chat-panel__close-mobile"
              onClick={onCloseMobile}
              aria-label="Cerrar asistente"
            >
              <CloseIcon size={18} />
            </Button>
          )}
        </div>
      </header>

      {onSelectCustomer && (
        <div className="nx-chat-session-bar">
          <label htmlFor="nexora-demo-customer" className="nx-chat-session-bar__label">
            Sesión demo
          </label>
          <select
            id="nexora-demo-customer"
            className="nx-chat-session-bar__select"
            value={customerId ?? ''}
            onChange={handleCustomerChange}
            disabled={isLoading}
          >
            {DEMO_CUSTOMER_PROFILES.map((profile) => (
              <option key={String(profile.id)} value={profile.id ?? ''}>
                {profile.label}
              </option>
            ))}
          </select>
          <span className="nx-chat-session-bar__hint">{activeProfile.hint}</span>
        </div>
      )}

      <div className="nx-chat-panel__body">
        {isHydrating ? (
          <p className="nx-chat-hydrating">Cargando historial de conversación...</p>
        ) : hasMessages ? (
          <MessageList messages={messages} isLoading={isLoading} />
        ) : (
          <EmptyChatState
            onSelectPrompt={onSendMessage}
            disabled={isLoading}
          />
        )}
      </div>

      {error && (
        <div className="nx-chat-panel__error" role="alert">
          {error}
        </div>
      )}

      <ChatInput onSend={onSendMessage} isLoading={isLoading || isHydrating} />
    </section>
  );
}
