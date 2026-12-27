import { Request, Response, NextFunction } from 'express';
import { getAnalyticsOverview, getDownloadAnalytics } from '../services/analyticsService.js';

export async function overview(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getAnalyticsOverview(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function downloads(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawDays = Number(req.query.days);
    const days = Number.isFinite(rawDays) && rawDays > 0 ? Math.floor(rawDays) : 14;
    const data = await getDownloadAnalytics(req.user!.id, days);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
