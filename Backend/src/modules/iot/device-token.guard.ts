import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { requireSecret } from '../../config/secrets';

/**
 * Auth REST aparte de Better Auth, solo para el surface de ingesta IoT
 * (simulador_iot.js y, a futuro, firmware ESP32/LoRa real) — dispositivos no manejan
 * cookies de sesión, así que conservan el patrón JWT-Bearer del Express viejo en vez de
 * forzarlos a un flujo de sesión pensado para navegadores.
 */
@Injectable()
export class DeviceTokenGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) throw new UnauthorizedException('Token requerido');
    try {
      jwt.verify(token, requireSecret('JWT_SECRET'));
      return true;
    } catch {
      throw new UnauthorizedException('Token inválido o vencido');
    }
  }
}
