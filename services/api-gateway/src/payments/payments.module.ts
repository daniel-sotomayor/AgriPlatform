import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentMethod } from './payment-method.entity';
import { PaymentIntent } from './payment-intent.entity';
import { User } from '../database/user.entity';
import { PaymentMethodsController } from './payment-methods.controller';
import { PaymentMethodsService } from './payment-methods.service';
import { PaymentsController } from './payments.controller';
import { PaymentIntentsService } from './payment-intents.service';
import { BscVerifierService } from './bsc-verifier.service';

@Module({
  imports: [TypeOrmModule.forFeature([PaymentMethod, PaymentIntent, User])],
  controllers: [PaymentMethodsController, PaymentsController],
  providers: [PaymentMethodsService, PaymentIntentsService, BscVerifierService],
  exports: [PaymentMethodsService, PaymentIntentsService],
})
export class PaymentMethodsModule {}
