import { SparklesIcon, UserIcon } from './Icons.jsx';
import './components.css';

export function Avatar({ role = 'assistant' }) {
  const isAssistant = role === 'assistant';

  return (
    <div
      className={`nx-avatar nx-avatar--${isAssistant ? 'assistant' : 'user'}`}
      aria-hidden="true"
    >
      {isAssistant ? <SparklesIcon size={16} /> : <UserIcon size={15} />}
    </div>
  );
}
