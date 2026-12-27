import { Request, Response, NextFunction } from 'express';
import { getOrEnsureProfile } from '../services/fileService.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/errors.js';
import { env } from '../config/env.js';

export async function getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const profile = await getOrEnsureProfile(userId);
    res.json({
      success: true,
      data: {
        user: {
          id: req.user!.id,
          email: req.user!.email,
        },
        profile,
        limits: {
          maxFileSizeBytes: env.maxFileSizeBytes,
          defaultStorageLimitBytes: env.defaultStorageLimitBytes,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : undefined;
    if (fullName === undefined) {
      throw new AppError(400, 'fullName is required.', 'VALIDATION_ERROR');
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('profiles')
      .update({ full_name: fullName })
      .eq('id', userId)
      .select('id, full_name, avatar_url, storage_used, storage_limit, created_at, updated_at')
      .single();

    if (error || !data) {
      throw new AppError(500, 'Failed to update profile.', 'PROFILE_UPDATE_FAILED');
    }

    res.json({
      success: true,
      data: {
        ...data,
        storage_used: Number(data.storage_used),
        storage_limit: Number(data.storage_limit),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const supabase = getSupabaseAdmin();

    // Clean up all S3 files belonging to the user before removing auth user
    const { data: files } = await supabase
      .from('files')
      .select('storage_key')
      .eq('user_id', userId);

    if (files && files.length > 0) {
      const { deleteS3Object } = await import('../services/s3Service.js');
      await Promise.allSettled(files.map((f) => deleteS3Object(f.storage_key)));
    }

    const { error } = await supabase.auth.admin.deleteUser(userId);
    if (error) {
      throw new AppError(500, 'Failed to delete user account.', 'ACCOUNT_DELETE_FAILED');
    }

    res.json({
      success: true,
      data: { deleted: true },
    });
  } catch (err) {
    next(err);
  }
}
