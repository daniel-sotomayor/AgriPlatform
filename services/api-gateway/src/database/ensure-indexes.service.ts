import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

// CREATE INDEX IF NOT EXISTS / ADD COLUMN IF NOT EXISTS: seguro ante
// re-arranques y ante synchronize. En producción (synchronize=false) es la
// única vía para mantener el esquema; en desarrollo convive con lo que crea
// TypeORM por decorador sin duplicarlos (mismo nombre).
const INDEX_STATEMENTS: string[] = [
  // GET /parcels: lista por usuario ordenada por fecha de creación
  `CREATE INDEX IF NOT EXISTS "IDX_parcels_user_created" ON "parcels" ("user_id", "created_at" DESC)`,
  // Historial de pagos por usuario (ya limitado a 20 en el servicio)
  `CREATE INDEX IF NOT EXISTS "IDX_payment_intents_user_created" ON "payment_intents" ("user_id", "created_at" DESC)`,
  // Métodos de pago por usuario
  `CREATE INDEX IF NOT EXISTS "IDX_payment_methods_user" ON "payment_methods" ("user_id")`,
  // Landing: testimonios (tabla creada aquí por idempotencia; prod corre con synchronize=false)
  `CREATE TABLE IF NOT EXISTS testimonials (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id varchar(64) NOT NULL,
    author_name varchar(120),
    rating int NOT NULL,
    content text NOT NULL,
    is_anonymous boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT testimonials_rating_check CHECK (rating BETWEEN 1 AND 10)
  )`,
  `CREATE INDEX IF NOT EXISTS "IDX_testimonials_created" ON testimonials (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS "IDX_testimonials_user" ON testimonials (user_id)`,
  // Fase D1 — verificación de correo y restablecimiento de contraseña.
  // En prod (synchronize=false) estas columnas no las crea TypeORM: aquí sí.
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "verification_token" varchar(128)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "verification_expires_at" timestamptz`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_token" varchar(128)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_expires_at" timestamptz`,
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
