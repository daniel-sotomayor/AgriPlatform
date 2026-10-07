import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

// CREATE INDEX IF NOT EXISTS: seguro ante re-arranques y ante synchronize.
// En producción (synchronize=false) es la única vía para garantizar los
// índices de los listados más consultados; en desarrollo convive con los
// índices que crea TypeORM por decorador sin duplicarlos (mismo nombre).
const INDEX_STATEMENTS: string[] = [
  // GET /parcels: lista por usuario ordenada por fecha de creación
  `CREATE INDEX IF NOT EXISTS "IDX_parcels_user_created" ON "parcels" ("user_id", "created_at" DESC)`,
  // Historial de pagos por usuario (ya limitado a 20 en el servicio)
  `CREATE INDEX IF NOT EXISTS "IDX_payment_intents_user_created" ON "payment_intents" ("user_id", "created_at" DESC)`,
  // Métodos de pago por usuario
  `CREATE INDEX IF NOT EXISTS "IDX_payment_methods_user" ON "payment_methods" ("user_id")`,
];

@Injectable()
export class EnsureIndexesService implements OnModuleInit {
  private readonly logger = new Logger(EnsureIndexesService.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    let applied = 0;
    for (const sql of INDEX_STATEMENTS) {
      try {
        await this.dataSource.query(sql);
        applied += 1;
      } catch (error) {
        this.logger.warn(
          `No se pudo aplicar índice idempotente: ${(error as Error).message}`,
        );
      }
    }
    this.logger.log(
      `${applied}/${INDEX_STATEMENTS.length} índices idempotentes verificados (IF NOT EXISTS)`,
    );
  }
}
