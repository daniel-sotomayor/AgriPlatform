import { Injectable } from '@nestjs/common';

export type IntentType =
  | 'irrigation_advice'
  | 'soil_analysis'
  | 'weather_forecast'
  | 'crop_health'
  | 'territorial_planning'
  | 'parcel_management'
  | 'knowledge_query'
  | 'unknown';

export interface ClassifiedIntent {
  type: IntentType;
  confidence: number;
  agents: string[];
  parameters: Record<string, any>;
}

@Injectable()
export class IntentClassifier {
  private patterns: Map<IntentType, string[]> = new Map([
    [
      'irrigation_advice',
      ['riego', 'irrigation', 'water', 'agua', 'necesidad hídrica', 'cuándo regar', 'evapotranspiración'],
    ],
    [
      'soil_analysis',
      ['suelo', 'soil', 'erosión', 'erosion', 'capacidad', 'textura', 'pH', 'conservación'],
    ],
    [
      'weather_forecast',
      ['pronóstico', 'forecast', 'clima', 'weather', 'lluvia', 'temperatura', 'precipitación'],
    ],
    [
      'crop_health',
      ['salud', 'health', 'NDVI', 'vegetación', 'estrés', 'stress', 'plaga', 'enfermedad'],
    ],
    [
      'territorial_planning',
      ['planificación', 'planning', 'zona', 'zoning', 'inundación', 'territorial', 'cuencas'],
    ],
    [
      'parcel_management',
      ['parcela', 'parcel', 'campo', 'field', 'crear', 'crear parcela', 'dibujar'],
    ],
    [
      'knowledge_query',
      ['noticias', 'news', 'capacitación', 'training', 'aprender', 'tutorial', 'curso'],
    ],
  ]);

  classify(query: string): ClassifiedIntent {
    const normalizedQuery = query.toLowerCase().trim();
    let bestMatch: IntentType = 'unknown';
    let bestScore = 0;

    for (const [intent, keywords] of this.patterns) {
      let score = 0;
      for (const keyword of keywords) {
        if (normalizedQuery.includes(keyword)) {
          score++;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestMatch = intent;
      }
    }

    const confidence = bestScore > 0 ? Math.min(bestScore / 3, 1) : 0;

    return {
      type: bestMatch,
      confidence,
      agents: this.getAgentsForIntent(bestMatch),
      parameters: this.extractParameters(normalizedQuery),
    };
  }

  private getAgentsForIntent(intent: IntentType): string[] {
    const agentMap: Record<IntentType, string[]> = {
      irrigation_advice: ['SCIP-001', 'DINT-001', 'DINT-003'],
      soil_analysis: ['SCIP-002', 'DINT-003'],
      weather_forecast: ['SCIP-003', 'DINT-001'],
      crop_health: ['SCIP-004', 'DINT-002'],
      territorial_planning: ['SCIP-005', 'DINT-002', 'DINT-003'],
      parcel_management: ['BUSL-001'],
      knowledge_query: ['BUSL-003'],
      unknown: [],
    };
    return agentMap[intent];
  }

  private extractParameters(query: string): Record<string, any> {
    const params: Record<string, any> = {};

    const latLonMatch = query.match(/(-?\d+\.?\d*)[,\s]+(-?\d+\.?\d*)/);
    if (latLonMatch) {
      params.latitude = parseFloat(latLonMatch[1]);
      params.longitude = parseFloat(latLonMatch[2]);
    }

    const dateMatch = query.match(/(\d{1,2})\s*(de\s+)?(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)/i);
    if (dateMatch) {
      params.date = dateMatch[0];
    }

    return params;
  }
}
