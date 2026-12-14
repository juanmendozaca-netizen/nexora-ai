import { Badge } from './Badge.jsx';
import { Button } from './Button.jsx';
import { ShoppingBagIcon, SparklesIcon } from './Icons.jsx';
import './components.css';

export function StoreHeader({ onOpenChat, messageCount }) {
  return (
    <header className="nx-header">
      <div className="nx-header__brand">
        <div className="nx-header__logo" aria-hidden="true">
          <ShoppingBagIcon size={18} />
        </div>
        <div>
          <div className="nx-header__title-row">
            <span className="nx-header__title">NEXORA Store</span>
            <Badge variant="accent">Demo IA</Badge>
          </div>
          <p className="nx-header__subtitle">Tecnología y accesorios modernos</p>
        </div>
      </div>

      <div className="nx-header__actions">
        <Button
          variant="primary"
          size="sm"
          className="nx-header__mobile-chat-btn"
          onClick={onOpenChat}
        >
          <SparklesIcon size={15} />
          Asistente IA
          {messageCount > 0 && (
            <span className="nx-header__pill-count">{messageCount}</span>
          )}
        </Button>
      </div>
    </header>
  );
}
