import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { SendIcon } from '../../components/Icons.jsx';
import './chat.css';

export function ChatInput({ onSend, isLoading = false }) {
  const [value, setValue] = useState('');

  const canSubmit = value.trim().length > 0 && !isLoading;

  const submitMessage = () => {
    if (!canSubmit) {
      return;
    }
    const text = value.trim();
    setValue('');
    onSend(text);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitMessage();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  };

  return (
    <form className="nx-chat-input" onSubmit={handleSubmit}>
      <div className="nx-chat-input__box">
        <label htmlFor="nexora-chat-field" className="sr-only">
          Escribe tu mensaje para el asistente virtual
        </label>
        <textarea
          id="nexora-chat-field"
          className="nx-chat-input__field"
          rows={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Escribe tu pregunta sobre productos, envíos o pedidos..."
          disabled={isLoading}
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="nx-chat-input__submit"
          disabled={!canSubmit}
          aria-label="Enviar mensaje"
        >
          <SendIcon size={16} />
          <span className="nx-chat-input__submit-text">Enviar</span>
        </Button>
      </div>
      <p className="nx-chat-input__hint">
        Presiona Enter para enviar · Conectado a NEXORA API
      </p>
    </form>
  );
}
