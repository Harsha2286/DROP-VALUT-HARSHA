import { Request, Response, NextFunction } from 'express';
import {
  confirmFileUpload,
  deleteUserFile,
  getUserFileById,
  listUserFiles,
  requestUploadUrl,
} from '../services/fileService.js';
import { confirmUploadSchema, uploadUrlSchema, uuidParamSchema } from '../validators/schemas.js';

export async function getUploadUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = uploadUrlSchema.parse(req.body);
    const result = await requestUploadUrl({
      userId: req.user!.id,
      fileName: body.fileName,
      mimeType: body.mimeType,
      fileSize: body.fileSize,
    });
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function confirmUpload(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = confirmUploadSchema.parse(req.body);
    const file = await confirmFileUpload({
      userId: req.user!.id,
      storageKey: body.storageKey,
      originalName: body.originalName,
      mimeType: body.mimeType,
      fileSize: body.fileSize,
    });
    res.status(201).json({ success: true, data: file });
  } catch (err) {
    next(err);
  }
}

export async function listFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const files = await listUserFiles(req.user!.id);
    res.json({ success: true, data: files });
  } catch (err) {
    next(err);
  }
}

export async function getFile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = uuidParamSchema.parse(req.params);
    const file = await getUserFileById(req.user!.id, id);
    res.json({ success: true, data: file });
  } catch (err) {
    next(err);
  }
}

export async function deleteFile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = uuidParamSchema.parse(req.params);
    await deleteUserFile(req.user!.id, id);
    res.json({ success: true, data: { deleted: true, id } });
  } catch (err) {
    next(err);
  }
}
