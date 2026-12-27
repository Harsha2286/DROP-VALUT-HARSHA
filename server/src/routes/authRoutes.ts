import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { deleteAccount, getMe, updateProfile } from '../controllers/authController.js';

const router = Router();

router.post('/me', requireAuth, getMe);
router.patch('/profile', requireAuth, updateProfile);
router.delete('/account', requireAuth, deleteAccount);

export default router;
