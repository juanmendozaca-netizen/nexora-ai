import { AppError } from '../../../shared/errors/AppError.js';

export function createConversationsController({ getConversationHistoryUseCase }) {
  return {
    async getHistory(req, res, next) {
      try {
        if (!getConversationHistoryUseCase) {
          throw new AppError('Conversation history storage is not configured', {
            statusCode: 503,
            code: 'CONVERSATION_STORAGE_UNAVAILABLE',
          });
        }

        const authenticatedCustomerId = req.customerContext?.customerId ?? null;
        const limit = req.query?.limit ? Number(req.query.limit) : 50;

        const data = await getConversationHistoryUseCase.execute({
          sessionToken: req.params.sessionToken,
          authenticatedCustomerId,
          limit,
        });

        res.status(200).json({
          success: true,
          data,
        });
      } catch (error) {
        next(error);
      }
    },
  };
}
