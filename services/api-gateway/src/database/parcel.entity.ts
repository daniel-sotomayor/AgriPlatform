import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('parcels')
export class Parcel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'user_id', type: 'varchar', length: 64 })
  user_id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  // G5 — PostGIS: la columna es geometry(Geometry,4326). TypeORM 1.x mapea
  // solo el muelle: escribe con ST_GeomFromGeoJSON($n)::geometry y lee con
  // ST_AsGeoJSON(...)::json, así que en la app siempre es GeoJSON.
  @Column({ type: 'geometry' })
  geometry: any;

  @Column({ name: 'area_ha', type: 'double precision', default: 0 })
  area_ha: number;

  @Column({ name: 'crop_id', type: 'varchar', length: 64, nullable: true })
  crop_id: string | null;

  @Column({ name: 'soil_type', type: 'varchar', length: 100, nullable: true })
  soil_type: string | null;

  @Column({ name: 'irrigation_method', type: 'varchar', length: 100, nullable: true })
  irrigation_method: string | null;

  @Column({ name: 'elevation_m', type: 'double precision', nullable: true })
  elevation_m: number | null;

  @Column({ name: 'slope_percent', type: 'double precision', nullable: true })
  slope_percent: number | null;

  // Capa GIS de origen (Fase G); null = creada manualmente/importación clásica
  @Index('IDX_parcels_layer')
  @Column({ name: 'layer_id', type: 'uuid', nullable: true })
  layer_id: string | null;

  // Atributos originales del feature de la capa (G7b); null en parcelas
  // creadas a mano. Base de la tabla de atributos (G6).
  @Column({ type: 'jsonb', nullable: true })
  properties: Record<string, any> | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;
}
