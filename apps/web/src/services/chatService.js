const DEFAULT_API_BASE_URL = 'http://localhost:3000/api/v1';

function getApiBaseUrl() {
  const configured =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL).trim()
      : DEFAULT_API_BASE_URL;

  return configured.replace(/\/+$/, '');
}

const FRIENDLY_ERROR_MESSAGES = {
  AI_PROVIDER_NOT_CONFIGURED:
    'El servicio de inteligencia artificial aún no está configurado en el servidor. Contacta al administrador.',
  EMBEDDING_PROVIDER_NOT_CONFIGURED:
    'El servicio de inteligencia artificial aún no está configurado en el servidor. Contacta al administrador.',
  AI_RATE_LIMIT_EXCEEDED:
    'El servicio de IA alcanzó temporalmente el límite de solicitudes. Intenta nuevamente en unos segundos.',
  EMBEDDING_RATE_LIMIT_EXCEEDED:
    'El servicio de búsqueda semántica alcanzó el límite de solicitudes. Intenta nuevamente en unos segundos.',
  AI_PROVIDER_UNAVAILABLE:
    'El servicio de IA no está disponible temporalmente. Intenta nuevamente más tarde.',
  EMBEDDING_PROVIDER_UNAVAILABLE:
    'El servicio de embeddings no está disponible temporalmente. Intenta nuevamente más tarde.',
  VECTOR_STORE_UNAVAILABLE:
    'La base vectorial Qdrant no está disponible en este momento. Verifica que el contenedor de Qdrant esté activo.',
  CONVERSATION_NOT_FOUND:
    'No se encontró la conversación previa. Inicia una nueva consulta.',
  CONVERSATION_ACCESS_DENIED:
    'No tienes permisos para acceder a esa conversación.',
  VALIDATION_ERROR:
    'El mensaje ingresado no cumple el formato permitido.',
};

function buildRequestHeaders(customerId) {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (Number.isInteger(customerId) && customerId > 0) {
    headers['x-customer-id'] = String(customerId);
  }

  return headers;
}

async function parseApiResponse(response) {
  const payload = await response.json().catch(() => null);

  if (!response.ok || payload?.success === false) {
    const code = payload?.error?.code ?? 'API_ERROR';
    const message =
      FRIENDLY_ERROR_MESSAGES[code] ??
      payload?.error?.message ??
      `Error al comunicarse con el servidor (HTTP ${response.status}).`;

    const error = new Error(message);
    error.code = code;
    error.status = response.status;
    throw error;
  }

  return payload.data;
}

/**
 * Envía un mensaje del usuario al backend REST (POST /api/v1/chat).
 */
export async function sendChatMessage({
  message,
  conversationId = null,
  customerId = null,
  channel = 'web',
  baseUrl = getApiBaseUrl(),
}) {
  const trimmedMessage = typeof message === 'string' ? message.trim() : '';

  if (!trimmedMessage) {
    throw new Error('El mensaje no puede estar vacío.');
  }

  const body = {
    message: trimmedMessage,
    channel,
  };

  if (conversationId) {
    body.conversationId = conversationId;
  }

  let response;
  try {
    response = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: buildRequestHeaders(customerId),
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      'No fue posible conectar con el servidor de NEXORA AI. Verifica que el backend esté ejecutándose en el puerto 3000.',
    );
  }

  return parseApiResponse(response);
}

/**
 * Recupera el historial persistido de una conversación (GET /api/v1/conversations/:id/messages).
 */
export async function fetchConversationHistory({
  conversationId,
  customerId = null,
  baseUrl = getApiBaseUrl(),
}) {
  if (!conversationId) {
    return null;
  }

  let response;
  try {
    response = await fetch(
      `${baseUrl}/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'GET',
        headers: buildRequestHeaders(customerId),
      },
    );
  } catch {
    return null;
  }

  if (response.status === 404 || response.status === 403) {
    return null;
  }

  return parseApiResponse(response);
}
