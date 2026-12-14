import crypto from 'node:crypto';
import { mapMysqlError } from '../../../shared/database/mysqlErrors.js';
import { ConversationRepository } from '../domain/ConversationRepository.js';

function mapConversationRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    customerId: row.customer_id,
    sessionToken: row.session_token,
    title: row.title,
    channel: row.channel,
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessageRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: row.content,
    aiProvider: row.ai_provider,
    aiModel: row.ai_model,
    tokensUsed: row.tokens_used,
    latencyMs: row.latency_ms,
    createdAt: row.created_at,
  };
}

export class MysqlConversationRepository extends ConversationRepository {
  constructor(pool) {
    super();
    this.pool = pool;
  }

  async create({
    customerId = null,
    sessionToken = crypto.randomUUID(),
    title = null,
    channel = 'web',
    status = 'open',
  } = {}) {
    try {
      const [result] = await this.pool.execute(
        `INSERT INTO conversations (customer_id, session_token, title, channel, status)
         VALUES (?, ?, ?, ?, ?)`,
        [customerId, sessionToken, title, channel, status],
      );

      return this.findById(result.insertId);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async findById(id) {
    try {
      const [rows] = await this.pool.execute(
        `SELECT id, customer_id, session_token, title, channel, status,
                started_at, ended_at, created_at, updated_at
         FROM conversations
         WHERE id = ?
         LIMIT 1`,
        [id],
      );

      return mapConversationRow(rows[0]);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async findBySessionToken(sessionToken) {
    try {
      const [rows] = await this.pool.execute(
        `SELECT id, customer_id, session_token, title, channel, status,
                started_at, ended_at, created_at, updated_at
         FROM conversations
         WHERE session_token = ?
         LIMIT 1`,
        [sessionToken],
      );

      return mapConversationRow(rows[0]);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async listByCustomerId(customerId) {
    try {
      const [rows] = await this.pool.execute(
        `SELECT id, customer_id, session_token, title, channel, status,
                started_at, ended_at, created_at, updated_at
         FROM conversations
         WHERE customer_id = ?
         ORDER BY created_at DESC`,
        [customerId],
      );

      return rows.map(mapConversationRow);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async updateStatus(id, status) {
    try {
      const endedAtClause = status === 'closed' ? ', ended_at = CURRENT_TIMESTAMP' : '';
      await this.pool.execute(
        `UPDATE conversations
         SET status = ?${endedAtClause}
         WHERE id = ?`,
        [status, id],
      );

      return this.findById(id);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async addMessage({
    conversationId,
    role,
    content,
    aiProvider = null,
    aiModel = null,
    tokensUsed = null,
    latencyMs = null,
  }) {
    try {
      const [result] = await this.pool.execute(
        `INSERT INTO messages (
           conversation_id, role, content, ai_provider, ai_model, tokens_used, latency_ms
         )
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [conversationId, role, content, aiProvider, aiModel, tokensUsed, latencyMs],
      );

      const [rows] = await this.pool.execute(
        `SELECT id, conversation_id, role, content, ai_provider, ai_model,
                tokens_used, latency_ms, created_at
         FROM messages
         WHERE id = ?
         LIMIT 1`,
        [result.insertId],
      );

      return mapMessageRow(rows[0]);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async listMessages(conversationId, { limit = 50 } = {}) {
    try {
      const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
      const [rows] = await this.pool.query(
        `SELECT id, conversation_id, role, content, ai_provider, ai_model,
                tokens_used, latency_ms, created_at
         FROM messages
         WHERE conversation_id = ?
         ORDER BY created_at ASC, id ASC
         LIMIT ?`,
        [conversationId, safeLimit],
      );

      return rows.map(mapMessageRow);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }
}
