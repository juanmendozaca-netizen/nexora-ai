import { AppError } from '../../../shared/errors/AppError.js';

/**
 * Registro controlado (whitelist) de herramientas autorizadas para tool calling.
 * Impide que el modelo ejecute operaciones no registradas o SQL directo.
 */
export class ToolRegistry {
  constructor(tools = []) {
    this.tools = new Map();

    for (const tool of tools) {
      this.register(tool);
    }
  }

  register(tool) {
    if (!tool?.name || typeof tool.handler !== 'function' || !tool.parameters) {
      throw new Error('Invalid tool registration: name, parameters, and handler are required');
    }

    this.tools.set(tool.name, tool);
  }

  hasTools() {
    return this.tools.size > 0;
  }

  getDeclarations() {
    return Array.from(this.tools.values()).map((tool) => ({
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    }));
  }

  async executeToolCall({ name, args = {}, context = {} }) {
    const tool = this.tools.get(name);

    if (!tool) {
      return {
        ok: false,
        code: 'TOOL_NOT_ALLOWED',
        response: {
          error: {
            code: 'TOOL_NOT_ALLOWED',
            message: `La herramienta "${name}" no está autorizada.`,
          },
        },
      };
    }

    try {
      const output = await tool.handler({
        args: args && typeof args === 'object' ? args : {},
        context,
      });

      return {
        ok: true,
        code: 'OK',
        response: { output },
      };
    } catch (error) {
      if (error instanceof AppError) {
        return {
          ok: false,
          code: error.code,
          response: {
            error: {
              code: error.code,
              message: error.message,
            },
          },
        };
      }

      return {
        ok: false,
        code: 'TOOL_EXECUTION_ERROR',
        response: {
          error: {
            code: 'TOOL_EXECUTION_ERROR',
            message: 'No fue posible completar la consulta solicitada en este momento.',
          },
        },
      };
    }
  }
}
