import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Layer } from '../database/layer.entity';
import { LayersController } from './layers.controller';
import { LayersService } from './layers.service';

@Module({
  imports: [TypeOrmModule.forFeature([Layer])],
  controllers: [LayersController],
  providers: [LayersService],
})
export class LayersModule {}
