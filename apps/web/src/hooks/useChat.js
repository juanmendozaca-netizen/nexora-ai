import { useCallback, useEffect, useState } from 'react';
import {
  fetchConversationHistory,
  sendChatMessage,
} from '../services/chatService.js';

function getStorageKey(customerId) {
  return `nexora_ai_session_${customerId ?? 'guest'}`;
}

function readStoredSessionId(customerId) {
  try {
    return window.localStorage.getItem(getStorageKey(customerId)) || null;
  } catch {
    return null;
  }
}

function writeStoredSessionId(customerId, sessionId) {
  try {
    const key = getStorageKey(customerId);
    if (sessionId) {
      window.localStorage.setItem(key, sessionId);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function useChat({ initialCustomerId = null } = {}) {
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [conversationId, setConversationId] = useState(() =>
    readStoredSessionId(initialCustomerId),
  );
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isHydrating, setIsHydrating] = useState(() =>
    Boolean(readStoredSessionId(initialCustomerId)),
  );
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isHydrating || !conversationId) {
      return undefined;
    }

    let isCancelled = false;

    fetchConversationHistory({
      conversationId,
      customerId,
    })
      .then((history) => {
        if (isCancelled) {
          return;
        }

        if (!history) {
          writeStoredSessionId(customerId, null);
          setConversationId(null);
          setMessages([]);
          return;
        }

        setConversationId(history.conversationId);
        setMessages(history.messages ?? []);
      })
      .catch(() => {
        if (!isCancelled) {
          setMessages([]);
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsHydrating(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [conversationId, customerId, isHydrating]);

  const selectCustomer = useCallback(
    (nextCustomerId) => {
      if (isLoading || nextCustomerId === customerId) {
        return;
      }

      const storedSessionId = readStoredSessionId(nextCustomerId);
      setCustomerId(nextCustomerId);
      setConversationId(storedSessionId);
      setMessages([]);
      setError(null);
      setIsHydrating(Boolean(storedSessionId));
    },
    [customerId, isLoading],
  );

  const sendMessage = useCallback(
    async (rawText) => {
      const content = rawText.trim();
      if (!content || isLoading || isHydrating) {
        return;
      }

      const optimisticUserMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content,
        createdAt: new Date().toISOString(),
      };

      setError(null);
      setMessages((prev) => [...prev, optimisticUserMessage]);
      setIsLoading(true);

      try {
        const response = await sendChatMessage({
          message: content,
          conversationId,
          customerId,
        });

        setConversationId(response.conversationId);
        writeStoredSessionId(customerId, response.conversationId);

        const assistantMessage = {
          ...response.message,
          metadata: response.metadata ?? null,
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err) {
        if (err?.code === 'CONVERSATION_NOT_FOUND') {
          writeStoredSessionId(customerId, null);
          setConversationId(null);
        }

        setError(
          err instanceof Error
            ? err.message
            : 'No fue posible obtener una respuesta en este momento.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [conversationId, customerId, isHydrating, isLoading],
  );

  const clearConversation = useCallback(() => {
    if (isLoading) {
      return;
    }
    writeStoredSessionId(customerId, null);
    setMessages([]);
    setConversationId(null);
    setIsHydrating(false);
    setError(null);
  }, [customerId, isLoading]);

  return {
    customerId,
    messages,
    conversationId,
    isLoading,
    isHydrating,
    error,
    selectCustomer,
    sendMessage,
    clearConversation,
  };
}
