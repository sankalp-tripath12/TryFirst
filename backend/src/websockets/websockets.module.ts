import { Module } from '@nestjs/common';
import { StockGateway } from './reservation.gateway';

@Module({
  providers: [StockGateway],
  exports: [StockGateway],
})
export class WebsocketsModule {}
