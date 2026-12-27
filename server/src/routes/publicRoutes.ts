import { Router } from 'express';
import { publicShareRateLimiter } from '../middleware/rateLimit.js';
import {
  downloadPublicShare,
  getPublicShare,
  verifyPublicShare,
} from '../controllers/publicController.js';

const router = Router();

router.use(publicShareRateLimiter);

router.get('/:token', getPublicShare);
router.post('/:token/verify', verifyPublicShare);
router.post('/:token/download', downloadPublicShare);

export default router;
