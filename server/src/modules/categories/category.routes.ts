import { Router } from 'express';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Category } from './category.model';

export const categoryRouter = Router();

categoryRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 }).lean();
    sendResponse(res, 200, 'Categories retrieved successfully', categories);
  })
);
