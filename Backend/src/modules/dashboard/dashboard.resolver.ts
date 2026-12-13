import { Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { DashboardStats, NotificacionesResultado } from './types/dashboard.object-type';
import { DashboardService } from './dashboard.service';

@Resolver()
@UseGuards(SessionGuard)
export class DashboardResolver {
  constructor(private readonly service: DashboardService) {}

  @Query(() => DashboardStats)
  dashboardStats(@CurrentUser() user: AuthUser) {
    return this.service.stats(user);
  }

  @Query(() => NotificacionesResultado)
  notificaciones(@CurrentUser() user: AuthUser) {
    return this.service.notificaciones(user);
  }
}
