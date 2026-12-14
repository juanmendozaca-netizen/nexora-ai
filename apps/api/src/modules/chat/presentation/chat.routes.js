import { Router } from 'express';

export function createChatRouter({ chatController }) {
  const router = Router();

  router.post('/', chatController.sendMessage);

  return router;
}
