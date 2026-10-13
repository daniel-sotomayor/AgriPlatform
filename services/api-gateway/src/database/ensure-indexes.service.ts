import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

// CREATE INDEX IF NOT EXISTS / ADD COLUMN IF NOT EXISTS: seguro ante
// re-arranques y ante synchronize. En producción (synchronize=false) es la
// única vía para mantener el esquema; en desarrollo convive con lo que crea
// TypeORM por decorador sin duplicarlos (mismo nombre).
export const INDEX_STATEMENTS: string[] = [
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
  // Fase G — capas GIS del Plan Territorial (prod corre con synchronize=false)
  `CREATE TABLE IF NOT EXISTS layers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id varchar(64) NOT NULL,
    name varchar(255) NOT NULL,
    source_file varchar(512),
    format varchar(20) NOT NULL,
    source_layer varchar(255),
    crs_origin varchar(64),
    feature_count int NOT NULL DEFAULT 0,
    imported_count int NOT NULL DEFAULT 0,
    bbox jsonb,
    status varchar(20) NOT NULL DEFAULT 'parsed',
    warnings jsonb,
    parse_id varchar(64),
    available_layers jsonb,
    attribute_fields jsonb,
    hidden boolean NOT NULL DEFAULT false,
    error varchar(512),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "IDX_layers_user_created" ON layers (user_id, created_at DESC)`,
  // G7 — columnas nuevas sobre la tabla ya existente en prod (idempotente)
  `ALTER TABLE "layers" ADD COLUMN IF NOT EXISTS "available_layers" jsonb`,
  `ALTER TABLE "layers" ADD COLUMN IF NOT EXISTS "attribute_fields" jsonb`,
  `ALTER TABLE "layers" ADD COLUMN IF NOT EXISTS "hidden" boolean NOT NULL DEFAULT false`,
  `ALTER TABLE "layers" ADD COLUMN IF NOT EXISTS "error" varchar(512)`,
  `ALTER TABLE "layers" ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now()`,
  // parcelas vinculadas a la capa de origen (SET NULL al borrar la capa se
  // decide en el servicio: aquí solo garantizamos la columna e índice)
  `ALTER TABLE "parcels" ADD COLUMN IF NOT EXISTS "layer_id" uuid`,
  `CREATE INDEX IF NOT EXISTS "IDX_parcels_layer" ON parcels (layer_id) WHERE layer_id IS NOT NULL`,
  // G7b — atributos originales del feature (tabla de atributos futura)
  `ALTER TABLE "parcels" ADD COLUMN IF NOT EXISTS "properties" jsonb`,
  // G5 — PostGIS: extensión + migración de parcels.geometry de jsonb a
  // geometry(Geometry,4326) + índice GIST. Secuencia tolerante: si un
  // registro tiene GeoJSON malformado, el ALTER directo revienta entero
  // (pasado en prod: "coordinates not sufficiently nested"), así que se
  // convierte a text, se valida fila a fila (las inválidas → Point(0,0)
  // con NOTICE) y recién entonces a geometry. Cada paso es condicional
  // por format_type: si la columna ya es geometry(Geometry,4326) no se
  // toca nada. Si PostGIS no estuviera disponible, cada statement falla
  // por separado (warn) y la app sigue en jsonb.
  `CREATE EXTENSION IF NOT EXISTS postgis`,
  `DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'parcels'
      AND a.attname = 'geometry'
      AND NOT a.attisdropped
      AND format_type(a.atttypid, a.atttypmod) = 'jsonb'
  ) THEN
    ALTER TABLE parcels ALTER COLUMN geometry TYPE text USING (geometry::text);
  END IF;
END $$;`,
  `DO $$
DECLARE
  r RECORD;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'parcels'
      AND a.attname = 'geometry'
      AND NOT a.attisdropped
      AND format_type(a.atttypid, a.atttypmod) = 'text'
  ) THEN
    FOR r IN SELECT id, geometry FROM parcels WHERE geometry IS NOT NULL AND geometry <> '' LOOP
      BEGIN
        PERFORM ST_SetSRID(ST_GeomFromGeoJSON(r.geometry), 4326);
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'geometry no convertible id=% -> Point(0,0): %', r.id, SQLERRM;
        UPDATE parcels SET geometry = '{"type":"Point","coordinates":[0,0]}' WHERE id = r.id;
      END;
    END LOOP;
  END IF;
END $$;`,
  `DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'parcels'
      AND a.attname = 'geometry'
      AND NOT a.attisdropped
      AND format_type(a.atttypid, a.atttypmod) = 'text'
  ) THEN
    ALTER TABLE parcels
      ALTER COLUMN geometry TYPE geometry(Geometry, 4326)
      USING (
        CASE
          WHEN geometry IS NULL OR geometry = '' THEN NULL
          ELSE ST_SetSRID(ST_GeomFromGeoJSON(geometry), 4326)
        END
      );
  END IF;
END $$;`,
  `DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'parcels'
      AND a.attname = 'geometry'
      AND NOT a.attisdropped
      AND format_type(a.atttypid, a.atttypmod) = 'geometry'
  ) THEN
    ALTER TABLE parcels
      ALTER COLUMN geometry TYPE geometry(Geometry, 4326);
  END IF;
END $$;`,
  `CREATE INDEX IF NOT EXISTS "IDX_parcels_geometry_gist" ON parcels USING GIST (geometry)`,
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
