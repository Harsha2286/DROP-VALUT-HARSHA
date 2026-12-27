import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createShare,
  deleteShare,
  getShare,
  listShares,
  updateShare,
} from '../controllers/shareController.js';

const router = Router();

router.use(requireAuth);

router.post('/', createShare);
router.get('/', listShares);
router.get('/:id', getShare);
router.patch('/:id', updateShare);
router.delete('/:id', deleteShare);

export default router;
