import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { logoUpload } from '../../lib/upload';
import * as AuthController from './auth.controller';

export const authRouter = Router();

// Public routes
authRouter.post('/send-otp', AuthController.sendOtp);
authRouter.post('/verify-otp', AuthController.verifyOtp);

// Protected routes
authRouter.get('/me', authenticate, AuthController.getMe);
authRouter.patch('/profile', authenticate, AuthController.updateProfile);

// Logo upload: multipart/form-data, field name: "logo"
authRouter.post('/logo', authenticate, logoUpload.single('logo'), AuthController.uploadLogo);
