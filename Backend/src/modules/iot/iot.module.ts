import { Module } from '@nestjs/common';
import { IotResolver } from './iot.resolver';
import { IotService } from './iot.service';
import { IotIngestController } from './iot-ingest.controller';
import { ChirpStackWebhookController } from './chirpstack-webhook.controller';
import { DeviceTokenGuard } from './device-token.guard';

@Module({
  controllers: [IotIngestController, ChirpStackWebhookController],
  providers: [IotResolver, IotService, DeviceTokenGuard],
})
export class IotModule {}
