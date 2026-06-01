import { Router } from 'express';

import { v1 } from './v1';

export const routes = Router();

routes.get('/health', (_req, res) => res.json({ ok: true }));
routes.use('/v1', v1);
