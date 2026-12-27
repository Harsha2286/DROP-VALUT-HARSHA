import { Request, Response, NextFunction } from 'express';
import {
  executePublicShareDownload,
  getPublicShareMetadata,
  verifyPublicSharePassword,
} from '../services/shareService.js';
import { tokenParamSchema, verifySharePasswordSchema } from '../validators/schemas.js';

export async function getPublicShare(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token } = tokenParamSchema.parse(req.params);
    const metadata = await getPublicShareMetadata(token);
    res.json({ success: true, data: metadata });
  } catch (err) {
    next(err);
  }
}

export async function verifyPublicShare(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token } = tokenParamSchema.parse(req.params);
    const { password } = verifySharePasswordSchema.parse(req.body);
    const verified = await verifyPublicSharePassword(token, password);
    if (!verified) {
      res.status(403).json({
        success: false,
        error: {
          code: 'INVALID_PASSWORD',
          message: 'Incorrect password for this share link.',
        },
      });
      return;
    }
    res.json({ success: true, data: { verified: true } });
  } catch (err) {
    next(err);
  }
}

export async function downloadPublicShare(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token } = tokenParamSchema.parse(req.params);
    const password = typeof req.body?.password === 'string' ? req.body.password : undefined;
    const result = await executePublicShareDownload(token, password);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
