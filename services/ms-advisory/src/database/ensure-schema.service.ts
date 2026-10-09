import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

// DDL idempotente que corre al arrancar. En producción (synchronize=false) es
// la única vía de añadir columnas sin migraciones; en desarrollo convive con
// synchronize sin romper (ADD COLUMN IF NOT EXISTS es un no-op si ya existe).
const SCHEMA_STATEMENTS: string[] = [
  // Fase D2 — dedupe de emails de alertas: null = aún no notificada por correo.
  `ALTER TABLE "alerts" ADD COLUMN IF NOT EXISTS "notified_at" timestamptz`,
];

@Injectable()
export class EnsureSchemaService implements OnModuleInit {
  private readonly logger = new Logger(EnsureSchemaService.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    let applied = 0;
    for (const sql of SCHEMA_STATEMENTS) {
      try {
        await this.dataSource.query(sql);
        applied += 1;
      } catch (error) {
        this.logger.warn(
          `No se pudo aplicar sentencia idempotente: ${(error as Error).message}`,
        );
      }
    }
    this.logger.log(
      `${applied}/${SCHEMA_STATEMENTS.length} sentencias de esquema verificadas (IF NOT EXISTS)`,
    );
  }
}
