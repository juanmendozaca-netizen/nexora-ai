export function buildGroundedSystemPrompt({ baseSystemPrompt, fragments = [] }) {
  if (!Array.isArray(fragments) || fragments.length === 0) {
    return [
      baseSystemPrompt,
      '',
      '=== CONTEXTO DE LA BASE DE CONOCIMIENTOS ===',
      'No se encontraron fragmentos relevantes en la base de conocimientos verificada de NEXORA Store para esta consulta.',
      'Instrucción estricta: si la pregunta trata sobre precios, productos, envíos, devoluciones, garantías o políticas de la tienda y no hay contexto verificado, indícalo claramente al cliente y NO inventes información.',
    ].join('\n');
  }

  const formattedFragments = fragments
    .map((fragment, index) => {
      const header = `[Fragmento ${index + 1} | Fuente: ${fragment.title} (${fragment.source}) | Similitud: ${fragment.score}]`;
      return `${header}\n${fragment.content}`;
    })
    .join('\n\n---\n\n');

  return [
    baseSystemPrompt,
    '',
    '=== CONTEXTO VERIFICADO DE NEXORA STORE ===',
    formattedFragments,
    '=== FIN DEL CONTEXTO VERIFICADO ===',
    '',
    'Instrucciones de fundamentación (RAG):',
    '- Responde apoyándote estrictamente en los fragmentos del contexto verificado anterior.',
    '- No inventes precios, plazos, condiciones ni políticas que no figuren explícitamente en el contexto.',
    '- Si el contexto solo responde parcialmente la pregunta del cliente, indica con claridad qué información sí está confirmada y qué dato no está disponible.',
  ].join('\n');
}
