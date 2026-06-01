import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import * as DashboardController from './dashboard.controller';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);

dashboardRouter.get('/this-month', DashboardController.getThisMonth);
dashboardRouter.get('/', DashboardController.getDashboard);
