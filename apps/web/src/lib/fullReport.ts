import { PDFSection, downloadPDFReport, today } from '@/lib/exporters';
import { useParcelStore } from '@/stores/parcelStore';
import { useAlertStore } from '@/stores/alertStore';
import { weatherAPI, CurrentWeather, DailyForecast } from '@/services/weather';
import {
  climateAPI,
  cropHealthAPI,
  erosionAPI,
  forecastAPI,
  hydrologyAPI,
  knowledgeAPI,
  planningAPI,
  statsAPI,
} from '@/services/api';
import type { Parcel } from '@/types';

const CROP_LABELS: Record<string, string> = {
  maiz: 'Maíz',
  arroz: 'Arroz',
  papa: 'Papa',
  tomate: 'Tomate',
  frijol: 'Frijol',
  cafe: 'Café',
  cacao: 'Cacao',
  yuca: 'Yuca',
  platano: 'Plátano',
  sorgo: 'Sorgo',
};

const IRRIGATION_LABELS: Record<string, string> = {
  drip: 'Goteo',
  sprinkler: 'Aspersión',
  surface: 'Gravedad',
  furrow: 'Surco',
  rainfed: 'Secano (lluvia)',
  pivot: 'Pivot',
};

const DEFAULT_WEIGHTS: Record<string, number> = {
  water: 30,
  soil: 25,
  climate: 20,
  slope: 15,
  market: 10,
};

function cropLabel(id: string): string {
  return CROP_LABELS[id] ?? id;
}

function irrLabel(id?: string): string {
  if (!id) return 'Sin dato';
  return IRRIGATION_LABELS[id] ?? id;
}

function n1(v: number): number {
  return Math.round(v * 10) / 10;
}

function centroid(p: Parcel): { lat: number; lon: number } {
  const fallback = { lat: 4.71, lon: -74.07 };
  const coords: unknown = p.geometry?.coordinates;
  let ring: unknown = null;
  if (Array.isArray(coords)) {
    const first: unknown = coords[0];
    if (Array.isArray(first) && Array.isArray((first as unknown[])[0])) {
      ring = first; // GeoJSON correcto: coordinates = [ring]
    } else if (Array.isArray(first) && typeof (first as unknown[])[0] === 'number') {
      ring = coords; // geometría mal anidada: coordinates = ring plano
    }
  }
  if (!Array.isArray(ring) || ring.length === 0) return fallback;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of ring as unknown[]) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const [x, y] = pt as [unknown, unknown];
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (minX === Infinity) return fallback;
  return { lat: (minY + maxY) / 2, lon: (minX + maxX) / 2 };
}

function ringBbox(p: Parcel): string {
  const c = centroid(p);
  const d = 0.05;
  return `${c.lon - d},${c.lat - d},${c.lon + d},${c.lat + d}`;
}

function parcelInput(p: Parcel) {
  const c = centroid(p);
  return {
    id: p.id,
    name: p.name,
    lat: c.lat,
    lon: c.lon,
    soil_type: p.soil_type,
    crop_id: p.crop_id,
    irrigation_method: p.irrigation_method,
  };
}

async function guard<T>(p: Promise<T>, ms: number): Promise<T | null> {
  const safe = p.then((v) => v).catch(() => null);
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));
  try {
    const v = await Promise.race([safe, timeout]);
    return (v as T) ?? null;
  } catch {
    return null;
  }
}

function add(list: PDFSection[], heading: string, sec: Omit<PDFSection, 'heading'>): void {
  list.push({ heading: `${list.length + 1}. ${heading}`, ...sec });
}

function shortDate(iso: string): string {
  return iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : iso;
}

function shortMonth(m: string): string {
  return m.length >= 7 ? `${m.slice(5)}/${m.slice(2, 4)}` : m;
}

async function buildFullReportSections(): Promise<PDFSection[]> {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  if (!useParcelStore.getState().parcels.length) {
    for (let i = 0; i < 3 && !useParcelStore.getState().parcels.length; i++) {
      await guard(useParcelStore.getState().fetchParcels() as Promise<unknown>, 25000);
      if (i < 2 && !useParcelStore.getState().parcels.length) await sleep(6000);
    }
  }
  const parcels = useParcelStore.getState().parcels;
  if (!parcels.length) throw new Error('parcelas');

  await guard(
    Promise.resolve(useAlertStore.getState().refreshAlerts()) as Promise<unknown>,
    15000
  );
  const alerts = useAlertStore.getState().alerts;

  const p0 = parcels[0];
  const c = centroid(p0);
  const lat = c.lat;
  const lon = c.lon;
  const soil = p0.soil_type || 'loam';

  const [wx, fc, spi, gdd, scen, yld, ndvi, rusle, cap, sm, run, res, rank, art] =
    await Promise.all([
      guard(weatherAPI.getCurrent(lat, lon), 15000),
      guard(weatherAPI.getForecast(lat, lon, 7), 20000),
      guard(
        forecastAPI.getSpi(lat, lon).then((r) => r.data),
        60000
      ),
      guard(
        forecastAPI.getGdd(lat, lon).then((r) => r.data),
        30000
      ),
      guard(
        forecastAPI.getScenarios(lat, lon).then((r) => r.data),
        45000
      ),
      guard(
        statsAPI.getYield().then((r) => r.data),
        30000
      ),
      guard(
        cropHealthAPI.getHistory(ringBbox(p0), { days: 30, maxScenes: 6, maxCloud: 40 }).then((r) => r.data),
        60000
      ),
      guard(
        erosionAPI.getRusle(lat, lon, p0.crop_id, soil).then((r) => r.data),
        60000
      ),
      guard(
        erosionAPI.getCapability(lat, lon, p0.crop_id, soil).then((r) => r.data),
        60000
      ),
      guard(
        climateAPI.getSoilMoisture(lat, lon).then((r) => r.data),
        30000
      ),
      guard(
        hydrologyAPI.getRunoff(lat, lon, soil).then((r) => r.data),
        30000
      ),
      guard(
        hydrologyAPI.getReservoirBalance(lat, lon).then((r) => r.data),
        30000
      ),
      guard(
        planningAPI
          .rank(DEFAULT_WEIGHTS, parcels.map(parcelInput))
          .then((r) => r.data),
        45000
      ),
      guard(
        knowledgeAPI.getArticles().then((r) => r.data),
        20000
      ),
    ]);

  const sections: PDFSection[] = [];

  /* ------------------------------------------------------------------ 1 */
  const areaByCrop: Record<string, number> = {};
  const irrCount: Record<string, number> = {};
  let totalArea = 0;
  for (const p of parcels) {
    totalArea += p.area_ha || 0;
    areaByCrop[p.crop_id] = (areaByCrop[p.crop_id] || 0) + (p.area_ha || 0);
    irrCount[p.irrigation_method || 'unknown'] =
      (irrCount[p.irrigation_method || 'unknown'] || 0) + 1;
  }
  const cropKeys = Object.keys(areaByCrop).slice(0, 6);
  add(sections, 'Mi finca en resumen', {
    rows: [
      ['Parcelas registradas', String(parcels.length)],
      ['Superficie total', `${n1(totalArea)} ha`],
      ['Cultivos', Object.keys(areaByCrop).map(cropLabel).join(', ')],
      ['Suelos', [...new Set(parcels.map((p) => p.soil_type || 'sin dato'))].join(', ')],
      [
        'Formas de riego',
        Object.entries(irrCount)
          .map(([k, v]) => `${irrLabel(k)} (${v})`)
          .join(', '),
      ],
      ['Parcela de referencia', p0.name],
    ],
    chart: {
      title: 'Superficie por cultivo',
      labels: cropKeys.map(cropLabel),
      values: cropKeys.map((k) => n1(areaByCrop[k])),
      unit: 'ha',
      color: [16, 185, 129],
    },
    plain: `Usted tiene ${parcels.length} parcelas que suman ${n1(
      totalArea
    )} hectáreas en total. La gráfica le muestra cuánto terreno ocupa cada cultivo: concentre el cuidado y el riego en los cultivos que ocupan más superficie, porque son los que más producen y más afectan su economía.`,
  });

  /* ------------------------------------------------------------------ 2 */
  if (wx) {
    const tips: string[] = [];
    if (wx.precipitation > 0) tips.push('Está lloviendo: posponga el riego y evite aplicar pesticidas.');
    if (wx.temperature >= 30) tips.push('Hace calor: riegue temprano en la mañana o al atardecer.');
    if (wx.temperature <= 12) tips.push('Hay frío: proteja los cultivos más sensibles.');
    if (wx.windSpeed >= 20) tips.push('Viento fuerte: no pulverice ahora.');
    if (!tips.length) tips.push('Día tranquilo: aproveche para labores de campo.');
    add(sections, 'El clima de hoy', {
      rows: [
        ['Temperatura', `${n1(wx.temperature)} °C (sensación ${n1(wx.apparentTemperature)} °C)`],
        ['Humedad del aire', `${Math.round(wx.humidity)} %`],
        ['Viento', `${n1(wx.windSpeed)} km/h`],
        ['Lluvia en este momento', `${n1(wx.precipitation)} mm`],
        ['Estado del cielo', wx.weatherDescription || '—'],
      ],
      plain: tips.join(' '),
    });
  }

  /* ------------------------------------------------------------------ 3 */
  if (fc && fc.length) {
    add(sections, 'Lluvia y temperatura de la próxima semana', {
      rows: fc.map((d) => [
        shortDate(d.date),
        `Máx ${Math.round(d.tempMax)} °C / Mín ${Math.round(d.tempMin)} °C · lluvia ${n1(
          d.precipitation
        )} mm (${Math.round(d.precipitationProbability ?? 0)} %)`,
      ]),
      chart: {
        title: 'Lluvia esperada por día',
        labels: fc.map((d) => shortDate(d.date)),
        values: fc.map((d) => n1(d.precipitation)),
        unit: 'mm',
        color: [59, 130, 246],
      },
      plain: `De los próximos ${fc.length} días, ${
        fc.filter((d) => d.precipitation >= 1).length
      } tendrán lluvia notable (1 mm o más). En esos días no es necesario regar; en los días secos revise la humedad de la tierra por la mañana y riegue solo si está seca.`,
    });
  }

  /* ------------------------------------------------------------------ 4 */
  if (spi || gdd || scen) {
    const rows: [string, string][] = [];
    if (spi?.current) {
      rows.push(['Sequía actual (SPI)', `${spi.current.spi != null ? n1(spi.current.spi) : '—'} · ${spi.current.label}`]);
    }
    if (gdd) {
      rows.push(['Calor acumulado (GDD)', `${Math.round(gdd.accumulated)} °C-día (base 10 °C)`]);
    }
    if (scen?.delta) {
      rows.push([
        'Hacia 2040 (CMIP6)',
        `+${n1(scen.delta.tmax_c)} °C y ${
          scen.delta.precip_pct >= 0 ? '+' : ''
        }${n1(scen.delta.precip_pct)} % de lluvia`,
      ]);
    }
    const spiPts = (spi?.series ?? [])
      .filter((s: { spi: number | null }) => s.spi != null)
      .slice(-12);
    const section: Omit<PDFSection, 'heading'> = { rows };
    if (spiPts.length) {
      section.chart = {
        title: 'Sequía mes a mes (últimos 12 meses)',
        labels: spiPts.map((s: { month: string; spi: number | null }) => shortMonth(s.month)),
        values: spiPts.map((s: { spi: number | null }) => n1(s.spi ?? 0)),
        color: [16, 185, 129],
      };
    }
    const spiVal = spi?.current?.spi;
    let plain =
      'El SPI mide la sequía: arriba de 0 significa que llovió más de lo normal y abajo de 0 que llovió menos. Entre -1 y -2 hay sequía moderada; menor de -2 es sequía fuerte. ';
    if (spiVal != null) {
      plain +=
        spiVal > 0
          ? 'Ahora llueve por encima de lo normal: aproveche para llenar tanques y reservas de agua. '
          : 'Ahora hay menos lluvia de lo normal: ahorre agua y programe el riego con cuidado. ';
    }
    if (scen?.delta) {
      plain += `Hacia 2040 se esperan ${n1(scen.delta.tmax_c)} °C más de calor${
        scen.delta.precip_pct < 0 ? ' y menos lluvia' : ' y más lluvia'
      }: conviene sembrar variedades que resistan el calor y cuidar el agua.`;
    }
    add(sections, '¿Viene sequía? (SPI, GDD y clima futuro)', { ...section, plain });
  }

  /* ------------------------------------------------------------------ 5 */
  if (ndvi?.data?.length) {
    const pts = ndvi.data.filter((d: { date: string; ndvi: number | null }) => d.ndvi != null).slice(-14);
    const last = pts[pts.length - 1];
    const v = last?.ndvi ?? 0;
    const estado =
      v >= 0.7
        ? 'Verde fuerte (cultivo sano)'
        : v >= 0.5
          ? 'Verde normal (aceptable)'
          : v >= 0.3
            ? 'Estrés leve: revise plagas y riego'
            : 'Estrés fuerte: requiere atención';
    const section: Omit<PDFSection, 'heading'> = {
      rows: [
        ['Última lectura', last ? shortDate(last.date) : '—'],
        ['Verde del cultivo (NDVI)', `${n1(v)} — ${estado}`],
        ['Lecturas satelitales', String(ndvi.data.length)],
        ['Nubosidad admitida', `${ndvi.meta?.max_cloud ?? '≤ 40'} %`],
      ],
    };
    if (pts.length > 1) {
      section.chart = {
        title: 'Evolución del verde (NDVI)',
        labels: pts.map((d: { date: string }) => shortDate(d.date)),
        values: pts.map((d: { ndvi: number | null }) => n1(d.ndvi ?? 0)),
        color: [22, 163, 74],
        kind: 'line',
      };
    }
    add(sections, 'Mis cultivos vistos desde el satélite', {
      ...section,
      plain:
        'El satélite mide lo verde de su cultivo (NDVI): mientras más cerca de 1.0, más sano y fuerte está el cultivo; valores bajos (menos de 0.5) avisan estrés por falta de agua, plagas o mal suelo. Siga la línea de la gráfica: si baja varios días seguidos, revise el lote.',
    });
  }

  /* ------------------------------------------------------------------ 6 */
  if (rusle || cap) {
    const rows: [string, string][] = [];
    if (rusle) {
      rows.push(['Pérdida de suelo estimada', `${n1(rusle.soil_loss_t_ha_yr)} t/ha al año`]);
      rows.push(['Lo que el suelo aguanta', `${n1(rusle.tolerable_t_ha_yr)} t/ha al año`]);
      rows.push(['Clasificación', rusle.classification]);
    }
    if (cap) {
      rows.push(['Capacidad de uso (USDA)', `${cap.land_capability_class} (${cap.subclasses.join(', ')})`]);
      rows.push(['Uso permitido', cap.permitted_uses.slice(0, 90)]);
    }
    const section: Omit<PDFSection, 'heading'> = { rows };
    if (rusle) {
      section.chart = {
        title: 'Cuánto suelo pierde vs. cuánto aguanta',
        labels: ['Pérdida anual', 'Límite tolerable'],
        values: [n1(rusle.soil_loss_t_ha_yr), n1(rusle.tolerable_t_ha_yr)],
        unit: 't/ha',
        color: [245, 158, 11],
      };
    }
    const recs = (rusle?.recommendations ?? cap?.measures ?? []).slice(0, 2);
    const loss = rusle?.soil_loss_t_ha_yr;
    const tol = rusle?.tolerable_t_ha_yr;
    let plain = '';
    if (loss != null && tol != null) {
      plain =
        loss <= tol
          ? `Por ahora su suelo pierde ${n1(loss)} toneladas por hectárea al año, que está dentro de lo que la tierra resiste (${n1(tol)}). Mantenga las prácticas actuales. `
          : `Atención: su suelo pierde ${n1(loss)} toneladas por hectárea al año y lo tolerable son solo ${n1(
              tol
            )}. Si no actúa, la capa fértil se agota y la cosecha baja. `;
    }
    if (recs.length) plain += `Qué hacer: ${recs.join(' · ')}.`;
    add(sections, 'Mi suelo y cómo cuidarlo', { ...section, plain });
  }

  /* ------------------------------------------------------------------ 7 */
  if (sm) {
    const last = sm.days[sm.days.length - 1];
    const rows: [string, string][] = [];
    if (sm.current_pct != null) rows.push(['Humedad superficial ahora', `${Math.round(sm.current_pct)} %`]);
    if (last) {
      if (last.sm_0_1cm_pct != null) rows.push(['Capa 0–1 cm', `${Math.round(last.sm_0_1cm_pct)} %`]);
      if (last.sm_1_3cm_pct != null) rows.push(['Capa 1–3 cm', `${Math.round(last.sm_1_3cm_pct)} %`]);
      if (last.sm_3_9cm_pct != null) rows.push(['Capa 3–9 cm', `${Math.round(last.sm_3_9cm_pct)} %`]);
      rows.push(['Fecha de medición', last.date]);
    }
    const section: Omit<PDFSection, 'heading'> = { rows };
    if (last && (last.sm_0_1cm_pct != null || last.sm_1_3cm_pct != null || last.sm_3_9cm_pct != null)) {
      section.chart = {
        title: 'Humedad de la tierra por profundidad',
        labels: ['0–1 cm', '1–3 cm', '3–9 cm'],
        values: [
          n1(last.sm_0_1cm_pct ?? 0),
          n1(last.sm_1_3cm_pct ?? 0),
          n1(last.sm_3_9cm_pct ?? 0),
        ],
        unit: '%',
        color: [59, 130, 246],
      };
    }
    const hum = sm.current_pct;
    add(sections, 'Humedad de la tierra (4.4)', {
      ...section,
      plain:
        hum == null
          ? 'La humedad se mide con datos satelitales de la superficie: compare las tres barras; si todas están bajas (menos de 20 %) la tierra pide riego.'
          : hum >= 40
            ? `La tierra está húmeda (${Math.round(hum)} %): no riegue ahora para no encharcar las raíces.`
            : hum >= 20
              ? `La tierra tiene humedad moderada (${Math.round(hum)} %): si no llueve en1–2 días, prepare el riego.`
              : `La tierra está seca (${Math.round(hum)} %): riegue lo antes posible, preferible temprano en la mañana.`,
    });
  }

  /* ------------------------------------------------------------------ 8 */
  if (run || res) {
    const rows: [string, string][] = [];
    if (run) {
      rows.push(['Escurrimiento máximo esperado', `${n1(run.max_runoff_mm)} mm`]);
      rows.push(['Total escurrido (7 días)', `${n1(run.total_runoff_mm)} mm`]);
      rows.push(['Suelo (CN / grupo)', `${Math.round(run.curve_number)} / ${run.hydrologic_group}`]);
      const worst = [...run.days].sort((a, b) => b.runoff_mm - a.runoff_mm)[0];
      if (worst) rows.push(['Peor día', `${shortDate(worst.date)}: ${n1(worst.runoff_mm)} mm (${worst.classification})`]);
    }
    if (res) {
      rows.push(['Balance últimos 30 días', `${n1(res.past30.balance_mm)} mm (lluvia − evaporación)`]);
      rows.push(['Balance próximos 7 días', `${n1(res.next7.balance_mm)} mm`]);
      rows.push(['Tendencia del embalse', res.trend]);
    }
    const section: Omit<PDFSection, 'heading'> = { rows };
    if (res) {
      section.chart = {
        title: 'Balance del agua: lo que entra menos lo que sale',
        labels: ['Últimos 30 días', 'Próximos 7 días'],
        values: [n1(res.past30.balance_mm), n1(res.next7.balance_mm)],
        unit: 'mm',
        color: [14, 165, 233],
      };
    }
    const rec = run?.recommendations?.[0];
    add(sections, 'Agua de lluvia, escurrimiento y embalses', {
      ...section,
      plain: `Balance positivo (barra arriba de 0) = entra más agua de la que se evapora; balance negativo = se pierde agua y conviene reservarla. ${
        res?.interpretation ?? ''
      }${rec ? ` Consejo: ${rec}` : ''}`.trim(),
    });
  }

  /* ------------------------------------------------------------------ 9 */
  if (yld?.countries?.length) {
    const countries = yld.countries.slice(0, 6);
    add(sections, 'Cómo va el sector (estadísticas reales)', {
      rows: countries.map((c: { name: string; latest_year?: number | null; latest_value?: number | null; trend_per_year?: number | null }) => [
        c.name,
        `${c.latest_year ?? '—'}: ${c.latest_value != null ? Math.round(c.latest_value) : '—'} kg/ha${
          c.trend_per_year != null
            ? ` · ${c.trend_per_year >= 0 ? 'sube' : 'baja'} ${Math.abs(n1(c.trend_per_year))} kg/ha por año`
            : ''
        }`,
      ]),
      chart: {
        title: 'Rendimiento de cereales (kg/ha)',
        labels: countries.map((c: { name: string }) => c.name),
        values: countries.map((c: { latest_value?: number | null }) => c.latest_value ?? 0),
        unit: 'kg/ha',
        color: [234, 179, 8],
      },
      plain:
        'Los datos de la FAO/Banco Mundial muestran el promedio de cereales por país. Sirve para comparar: si otros países rinden más, hay margen para mejorar la técnica (semillas, abono, riego).',
    });
  }

  /* ------------------------------------------------------------------ 10 */
  if (alerts.length) {
    const counts = {
      critical: alerts.filter((a) => a.severity === 'critical').length,
      warning: alerts.filter((a) => a.severity === 'warning').length,
      info: alerts.filter((a) => a.severity === 'info').length,
    };
    add(sections, 'Alertas que necesita conocer', {
      rows: alerts.slice(0, 5).map((a) => [
        a.title,
        `${a.message.slice(0, 95)}${a.message.length > 95 ? '…' : ''}`,
      ]),
      chart: {
        title: 'Alertas activas por tipo',
        labels: ['Críticas', 'Advertencias', 'Información'],
        values: [counts.critical, counts.warning, counts.info],
        unit: '',
        color: [220, 38, 38],
      },
      plain: `Hay ${counts.critical} alertas críticas, ${counts.warning} de advertencia y ${counts.info} informativas. Atienda primero las críticas (pueden afectar la cosecha de inmediato) y después las de advertencia.`,
    });
  }

  /* ------------------------------------------------------------------ 11 */
  if (rank?.data?.length) {
    const zones = rank.data.slice(0, 6);
    add(sections, 'Aptitud de su territorio (planificación)', {
      rows: zones.map((z: { name: string; suitability: string; score: number }) => [z.name, `${z.suitability} (${Math.round(z.score)} puntos)`]),
      chart: {
        title: 'Puntaje de aptitud por zona',
        labels: zones.map((z: { name: string }) => z.name.slice(0, 14)),
        values: zones.map((z: { score: number }) => Math.round(z.score)),
        unit: 'pts',
        color: [16, 185, 129],
      },
      plain:
        'La planificación combina agua, suelo, clima, pendiente y mercado en un solo puntaje de 0 a 100. Las zonas "Excelente" y "Buena" son las recomendadas para sembrar o ampliar; las "Limitada" o "No apta" necesitan obras de conservación antes de sembrar.',
    });
  }

  /* ------------------------------------------------------------------ 12 */
  if (art?.data?.length) {
    const top = art.data.slice(0, 4);
    add(sections, 'Noticias y buenas prácticas', {
      rows: top.map((a: { title: string; category?: string; date?: string }) => [
        a.title,
        `${a.category ?? ''} ${a.date ? `· ${a.date}` : ''}`.trim(),
      ]),
      plain:
        'Artículos breves con consejos prácticos de la región. Puede leerlos completos en la sección "Noticias" de la aplicación.',
    });
  }

  /* ------------------------------------------------------------------ 13 */
  const consejos: string[] = [];
  const seen = new Set<string>();
  const push = (s?: string) => {
    const v = (s ?? '').trim();
    if (v && !seen.has(v)) {
      seen.add(v);
      consejos.push(v);
    }
  };
  (rusle?.recommendations ?? []).slice(0, 3).forEach(push);
  (run?.recommendations ?? []).slice(0, 2).forEach(push);
  (cap?.measures ?? []).slice(0, 2).forEach(push);
  alerts
    .filter((a) => a.action_required)
    .slice(0, 2)
    .forEach((a) => push(a.recommendation));
  if (!consejos.length) push('Revise semanalmente sus parcelas y registre cualquier cambio en la aplicación.');
  add(sections, 'Plan de acción de la semana', {
    rows: consejos.slice(0, 8).map((t, i) => [`Paso ${i + 1}`, t]),
    plain:
      'Este informe combina datos satelitales, estaciones públicas y modelos abiertos. Úselo como guía: antes de una decisión grande (abono fuerte, cambio de cultivo, obra hidráulica), confirme con un técnico agrícola de su zona.',
  });

  return sections;
}

/**
 * Descarga el informe PDF completo con TODOS los servicios de AgriPlatform:
 * parcelas, clima, pronóstico semanal, SPI/GDD/CMIP6, satélite (NDVI),
 * RUSLE/capacidad de suelo, humedad, escurrimiento, balance de embalses,
 * estadísticas FAO, alertas, planificación, noticias y plan de acción.
 * Devuelve la cantidad de secciones generadas (0 = sin datos).
 */
export async function downloadFullReport(): Promise<number> {
  let sections: PDFSection[] = [];
  try {
    sections = await buildFullReportSections();
  } catch (e) {
    if (e instanceof Error && e.message === 'parcelas') {
      throw new Error(
        'No pude cargar sus parcelas (servidor ocupado). Espere unos segundos y intente de nuevo.'
      );
    }
    throw e;
  }
  if (!sections.length) throw new Error('Sin datos para el informe');
  await downloadPDFReport(
    'Informe completo de mi finca',
    `Todos los servicios de AgriPlatform en un solo documento · ${today()} · fuentes: Open-Meteo, Sentinel-2, World Bank/FAO, SoilGrids, USDA, NASA, CMIP6`,
    sections,
    `informe-completo-${today()}`
  );
  return sections.length;
}
