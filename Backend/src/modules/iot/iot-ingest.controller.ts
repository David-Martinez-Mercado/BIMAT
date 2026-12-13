import { BadRequestException, Body, Controller, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { auth } from '../../auth/better-auth.config';
import { PrismaService } from '../../prisma/prisma.service';
import { IotService } from './iot.service';
import { CreateLecturaInput } from './dto/create-lectura.input';
import { CreateAlertaIotInput } from './dto/create-alerta.input';
import { DeviceTokenGuard } from './device-token.guard';
import { emitirTokenDispositivo } from '../../pqc/device-token';

// Espejo REST de POST /api/iot/lecturas y /api/iot/alertas del Express viejo — el único
// surface de la API pensado para dispositivos (simulador_iot.js, y a futuro firmware real),
// no para el frontend. Ver DeviceTokenGuard para el por qué de un JWT aparte de Better Auth.
@Controller('api/iot')
export class IotIngestController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly service: IotService,
  ) {}

  @Post('device-login')
  async deviceLogin(@Body('email') email: string, @Body('password') password: string) {
    if (!email || !password) throw new BadRequestException('email y password son requeridos');

    // Reusa la verificación de credenciales de Better Auth (mismo storage, mismos hooks de
    // PENDIENTE/SUSPENDIDO) en vez de comparar a mano contra Usuario.password — ese campo es
    // legado y puede no reflejar el hash real que Better Auth termine usando.
    const response = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
    if (!response.ok) throw new UnauthorizedException('Credenciales inválidas');

    const body = (await response.json()) as { user: { id: string } };
    const usuario = await this.prisma.usuario.findUnique({ where: { id: body.user.id }, select: { id: true, email: true, rol: true } });
    if (!usuario) throw new UnauthorizedException('Credenciales inválidas');

    // ML-DSA-65, llave propia de autenticacion; vigencia en DEVICE_TOKEN_TTL_DAYS (30 por defecto,
    // como antes: los gateways llaman a device-login al arrancar y no todos reintentan).
    const token = emitirTokenDispositivo(usuario.id, usuario.rol);
    return { token, usuario };
  }

  @Post('lecturas')
  @UseGuards(DeviceTokenGuard)
  crearLectura(@Body() input: CreateLecturaInput) {
    return this.service.crearLectura(input);
  }

  @Post('alertas')
  @UseGuards(DeviceTokenGuard)
  crearAlerta(@Body() input: CreateAlertaIotInput) {
    return this.service.crearAlerta(input);
  }
}
