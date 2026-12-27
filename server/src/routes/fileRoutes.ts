import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  confirmUpload,
  deleteFile,
  getFile,
  getUploadUrl,
  listFiles,
} from '../controllers/fileController.js';

const router = Router();

router.use(requireAuth);

router.post('/upload-url', getUploadUrl);
router.post('/confirm-upload', confirmUpload);
router.get('/', listFiles);
router.get('/:id', getFile);
router.delete('/:id', deleteFile);

export default router;
