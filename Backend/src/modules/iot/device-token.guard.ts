import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { verificarTokenDispositivo } from '../../pqc/device-token';

/**
 * Auth REST aparte de Better Auth, solo para el surface de ingesta IoT
 * (simulador_iot.js y, a futuro, firmware ESP32/LoRa real) — dispositivos no manejan
 * cookies de sesión, así que conservan el patrón JWT-Bearer del Express viejo en vez de
 * forzarlos a un flujo de sesión pensado para navegadores.
 *
 * El token ya no es un JWT HS256 con secreto compartido: es un token firmado con ML-DSA-65
 * (ver pqc/device-token.ts). Este guard solo necesita la llave PÚBLICA.
 */
@Injectable()
export class DeviceTokenGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) throw new UnauthorizedException('Token requerido');
    try {
      req.dispositivo = verificarTokenDispositivo(token);
      return true;
    } catch {
      throw new UnauthorizedException('Token inválido o vencido');
    }
  }
}
