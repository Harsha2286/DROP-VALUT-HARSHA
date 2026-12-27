import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { downloads, overview } from '../controllers/analyticsController.js';

const router = Router();

router.use(requireAuth);

router.get('/overview', overview);
router.get('/downloads', downloads);

export default router;
