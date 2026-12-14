import { Router } from 'express';

export function createConversationsRouter({ conversationsController }) {
  const router = Router();

  router.get('/:sessionToken/messages', conversationsController.getHistory);

  return router;
}
