import { Request, Response, NextFunction } from 'express';
import {
  createShareLink,
  deleteUserShare,
  getUserShareById,
  listUserShares,
  updateUserShare,
} from '../services/shareService.js';
import { createShareSchema, updateShareSchema, uuidParamSchema } from '../validators/schemas.js';

export async function createShare(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = createShareSchema.parse(req.body);
    const originHeader = req.get('origin');
    const forwardedProto = req.get('x-forwarded-proto') || req.protocol;
    const hostHeader = req.get('x-forwarded-host') || req.get('host');
    const baseUrlOverride =
      originHeader || (hostHeader ? `${forwardedProto}://${hostHeader}` : undefined);

    const result = await createShareLink({
      userId: req.user!.id,
      fileId: body.fileId,
      expiresIn: body.expiresIn,
      customExpiresAt: body.customExpiresAt,
      password: body.password,
      maxDownloads: body.maxDownloads,
      baseUrlOverride,
    });
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function listShares(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shares = await listUserShares(req.user!.id);
    res.json({ success: true, data: shares });
  } catch (err) {
    next(err);
  }
}

export async function getShare(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = uuidParamSchema.parse(req.params);
    const share = await getUserShareById(req.user!.id, id);
    res.json({ success: true, data: share });
  } catch (err) {
    next(err);
  }
}

export async function updateShare(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateShareSchema.parse(req.body);
    const updated = await updateUserShare(req.user!.id, id, body);
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteShare(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = uuidParamSchema.parse(req.params);
    await deleteUserShare(req.user!.id, id);
    res.json({ success: true, data: { deleted: true, id } });
  } catch (err) {
    next(err);
  }
}
