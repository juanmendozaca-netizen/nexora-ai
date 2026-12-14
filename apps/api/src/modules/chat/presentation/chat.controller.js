import { sendMessageSchema } from './chat.schemas.js';

export function createChatController({ chatService }) {
  return {
    async sendMessage(req, res, next) {
      try {
        const payload = sendMessageSchema.parse(req.body ?? {});
        const authenticatedCustomerId = req.customerContext?.customerId ?? null;

        const result = await chatService.sendMessage({
          message: payload.message,
          conversationId: payload.conversationId ?? null,
          channel: payload.channel,
          authenticatedCustomerId,
        });

        res.status(200).json({
          success: true,
          data: result,
        });
      } catch (error) {
        next(error);
      }
    },
  };
}
