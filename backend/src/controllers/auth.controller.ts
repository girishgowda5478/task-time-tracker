import type { NextFunction, Response } from 'express';
import type { EnvConfig } from '../config/env.js';
import {
  clearAuthCookie,
  setAuthCookie,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import type { AuthService } from '../services/auth.service.js';
import { unauthorized } from '../utils/errors.js';

export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly env: EnvConfig
  ) {}

  signup = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { user, token } = await this.authService.signup(req.body);
      setAuthCookie(res, token, this.env);
      res.status(201).json({ user, token });
    } catch (error) {
      next(error);
    }
  };

  login = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { user, token } = await this.authService.login(req.body);
      setAuthCookie(res, token, this.env);
      res.status(200).json({ user, token });
    } catch (error) {
      next(error);
    }
  };

  logout = async (_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      clearAuthCookie(res, this.env);
      res.status(200).json({ message: 'Logged out successfully' });
    } catch (error) {
      next(error);
    }
  };

  me = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw unauthorized();
      }
      res.status(200).json({ user: req.user });
    } catch (error) {
      next(error);
    }
  };
}
