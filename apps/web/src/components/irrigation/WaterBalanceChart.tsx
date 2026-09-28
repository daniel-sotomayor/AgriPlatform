import { Droplets, ArrowDown, ArrowUp, AlertTriangle } from 'lucide-react';

interface WaterBalanceProps {
  fieldCapacity: number;
  wiltingPoint: number;
  currentMoisture: number;
  etc: number;
  rainfall: number;
}

const STATUS_STYLES: Record<string, { text: string; bar: string }> = {
  red: { text: 'text-red-600', bar: 'bg-red-500' },
  yellow: { text: 'text-yellow-600', bar: 'bg-yellow-500' },
  blue: { text: 'text-blue-600', bar: 'bg-blue-500' },
  green: { text: 'text-green-600', bar: 'bg-green-500' },
};

export default function WaterBalanceChart({
  fieldCapacity,
  wiltingPoint,
  currentMoisture,
  etc,
  rainfall,
}: WaterBalanceProps) {
  const rootDepthM = 1;
  const fcMm = fieldCapacity * rootDepthM * 10;
  const wpMm = wiltingPoint * rootDepthM * 10;
  const currentMm = currentMoisture * rootDepthM * 10;
  const awFc = fcMm - wpMm;
  const depletion = fcMm - currentMm;
  const availableWater = Math.max(0, currentMm - wpMm);
  const percentAvailable = Math.max(0, Math.min(100, awFc > 0 ? (availableWater / awFc) * 100 : 0));

  const getStatus = () => {
    if (percentAvailable < 20) return { color: 'red', label: 'Crítico', icon: AlertTriangle };
    if (percentAvailable < 40) return { color: 'yellow', label: 'Bajo', icon: ArrowDown };
    if (percentAvailable < 70) return { color: 'blue', label: 'Normal', icon: Droplets };
    return { color: 'green', label: 'Óptimo', icon: ArrowUp };
  };

  const status = getStatus();
  const statusStyle = STATUS_STYLES[status.color];
  const indicatorLeft = Math.min(percentAvailable, 95);

  return (
    <div className="card">
      <h3 className="font-semibold mb-4 flex items-center gap-2">
        <Droplets className="w-5 h-5 text-water-600" />
        Balance Hídrico del Suelo
      </h3>

      <div className="relative h-48 mb-4">
        <div className="absolute inset-0 flex">
          <div className="flex-1 bg-red-100 dark:bg-red-900/40 rounded-l-lg" />
          <div className="flex-1 bg-yellow-100 dark:bg-yellow-900/40" />
          <div className="flex-1 bg-blue-100 dark:bg-blue-900/40" />
          <div className="flex-1 bg-green-100 dark:bg-green-900/40 rounded-r-lg" />
        </div>

        <div
          className="absolute top-0 bottom-0 w-1 bg-gray-900"
          style={{ left: `${indicatorLeft}%` }}
        >
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs px-2 py-0.5 rounded whitespace-nowrap">
            {currentMm.toFixed(0)} mm
          </div>
        </div>

        <div className="absolute top-0 bottom-0 right-0 w-0.5 border-r-2 border-dashed border-green-600">
          <div className="absolute -bottom-6 right-0 text-xs text-green-600 whitespace-nowrap">
            CC: {fcMm.toFixed(0)} mm
          </div>
        </div>

        <div className="absolute top-0 bottom-0 left-0 w-0.5 border-r-2 border-dashed border-red-600">
          <div className="absolute -bottom-6 left-0 text-xs text-red-600 whitespace-nowrap">
            PMP: {wpMm.toFixed(0)} mm
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mt-8">
        <div className="text-center p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
          <p className="text-sm text-gray-500 dark:text-gray-400">Agua Disponible</p>
          <p className="text-xl font-bold">{availableWater.toFixed(0)} mm</p>
          <p className="text-xs text-gray-400">{percentAvailable.toFixed(0)}% de capacidad</p>
        </div>
        <div className="text-center p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
          <p className="text-sm text-gray-500 dark:text-gray-400">Déficit</p>
          <p className="text-xl font-bold">{Math.max(0, depletion).toFixed(0)} mm</p>
          <p className="text-xs text-gray-400">por debajo de CC</p>
        </div>
      </div>

      <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
        <div className="flex items-center gap-2">
          <status.icon className={`w-5 h-5 ${statusStyle.text}`} />
          <span className={`font-medium ${statusStyle.text}`}>
            Estado: {status.label}
          </span>
        </div>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
          ETc: {etc} mm/día | Lluvia: {rainfall} mm
        </p>
      </div>
    </div>
  );
}
