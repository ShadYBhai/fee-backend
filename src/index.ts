import { app } from './app';
import { env } from './config/env';
import { logger } from './lib/logger';
import { startCronJobs } from './lib/cron';

app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'server listening');
  startCronJobs();
});
