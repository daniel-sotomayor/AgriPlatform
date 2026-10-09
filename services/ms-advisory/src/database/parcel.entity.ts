import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';

// Lectura sola de la tabla `parcels` (dueño: api-gateway). El cron de alertas
// necesita el id, el dueño, el nombre y la geometría para calcular el centroide
// y pedir el clima de esa ubicación. NO se escribe desde aquí.
@Entity('parcels')
export class Parcel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'user_id', type: 'varchar', length: 64 })
  user_id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  // GeoJSON Polygon/MultiPolygon tal cual lo guarda api-gateway.
  @Column({ type: 'jsonb' })
  geometry: any;
}
