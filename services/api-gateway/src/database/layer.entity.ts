import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * Capa territorial importada por una empresa/institución (Fase G):
 * un archivo .gpkg / .geojson / .zip (shapefile) / .kml subido al Plan
 * Territorial que, al confirmarse, se convierte en parcelas.
 */
@Entity('layers')
export class Layer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'user_id', type: 'varchar', length: 64 })
  user_id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ name: 'source_file', type: 'varchar', length: 512, nullable: true })
  source_file: string | null;

  // gpkg | geojson | json | zip | kml | kmz
  @Column({ type: 'varchar', length: 20 })
  format: string;

  // Nombre de la capa DENTRO del archivo (un .gpkg puede traer varias)
  @Column({ name: 'source_layer', type: 'varchar', length: 255, nullable: true })
  source_layer: string | null;

  // CRS de origen (ej. EPSG:4189); se reproyecta a EPSG:4326 al exportar
  @Column({ name: 'crs_origin', type: 'varchar', length: 64, nullable: true })
  crs_origin: string | null;

  // Total de features del archivo (puede superar lo importado: hay límite)
  @Column({ name: 'feature_count', type: 'int', default: 0 })
  feature_count: number;

  // Parcelas realmente creadas al confirmar la importación
  @Column({ name: 'imported_count', type: 'int', default: 0 })
  imported_count: number;

  // [minx, miny, maxx, maxy] en EPSG:4326 (o CRS de origen si sin reproyectar)
  @Column({ type: 'jsonb', nullable: true })
  bbox: number[] | null;

  // parsed → listo para confirmar; imported → ya creó parcelas; error
  @Column({ type: 'varchar', length: 20, default: 'parsed' })
  status: string;

  // Advertencias del parseo (geometrías inválidas, CRS asumido, límites...)
  @Column({ type: 'jsonb', nullable: true })
  warnings: string[] | null;

  // Handle del archivo temporal en ms-gis (TTL limitado; null tras importar)
  @Column({ name: 'parse_id', type: 'varchar', length: 64, nullable: true })
  parse_id: string | null;

  // Sub-capas del archivo con su meta (nombre, features, geometry_type, crs,
  // bbox) — guardada al subir para poder elegir cuál importar (G7a)
  @Column({ name: 'available_layers', type: 'jsonb', nullable: true })
  available_layers: any[] | null;

  // Unión de claves de properties de los features importados (base de la
  // futura tabla de atributos de G6)
  @Column({ name: 'attribute_fields', type: 'jsonb', nullable: true })
  attribute_fields: string[] | null;

  // Oculta en el mapa de Parcelas (la capa y sus parcelas siguen en el grid)
  @Column({ type: 'boolean', default: false })
  hidden: boolean;

  // Mensaje del último error de importación (status='error')
  @Column({ type: 'varchar', length: 512, nullable: true })
  error: string | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  // Lo actualiza TypeORM en cada save(): base del recovery de imports
  // atascados (G7c: importing + updated_at viejo → error)
  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;
}
