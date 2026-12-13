import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { requireSecret } from '../config/secrets';

// Sin valor por defecto: si JWT_SECRET falta o es uno publicado, el módulo no carga.
const JWT_SECRET = requireSecret('JWT_SECRET');

export interface AuthRequest extends Request {
  userId?: string;
  userRol?: string;
  userEmail?: string;
  userName?: string;
  esSuperAdmin?: boolean;
  esPrimario?: boolean;
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  try {
    // RIESGO: token en query param queda en logs de servidor y historial del navegador.
    // Usar solo para rutas de descarga de PDF. Migrar a presigned-URLs en producción.
    let token = req.headers.authorization?.replace('Bearer ', '') || (req.query.token as string);

    if (!token) {
      res.status(401).json({ error: 'Token requerido' });
      return;
    }

    const decoded = jwt.verify(token, JWT_SECRET) as any;
    req.userId = decoded.id;
    req.userRol = decoded.rol;
    req.userEmail = decoded.email;
    req.userName = decoded.nombre;
    req.esSuperAdmin = decoded.esSuperAdmin || false;
    req.esPrimario = decoded.esPrimario || false;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

export function requireRol(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.userRol) {
      res.status(401).json({ error: 'No autenticado' });
      return;
    }

    // SUPER_ADMIN tiene acceso a todo lo que ADMIN puede hacer
    const effectiveRoles = [...roles];
    if (roles.includes('ADMIN') && !roles.includes('SUPER_ADMIN')) {
      effectiveRoles.push('SUPER_ADMIN');
    }

    if (!effectiveRoles.includes(req.userRol)) {
      res.status(403).json({ error: `Acceso denegado. Se requiere rol: ${roles.join(' o ')}` });
      return;
    }
    next();
  };
}
