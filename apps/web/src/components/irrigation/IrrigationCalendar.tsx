import { Droplets, Calendar } from 'lucide-react';

interface CalendarDay {
  day: number;
  etc_mm: number;
  rainfall_mm: number;
  soil_moisture_mm: number;
  depletion_mm: number;
  irrigation_needed: boolean;
  irrigation_mm: number;
  irrigation_liters_ha: number;
}

interface IrrigationCalendarProps {
  schedule: CalendarDay[];
  totalDays: number;
}

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export default function IrrigationCalendar({ schedule, totalDays }: IrrigationCalendarProps) {
  const irrigationDays = schedule.filter((d) => d.irrigation_needed);

  const today = new Date();
  const startDow = today.getDay();
  const leadingBlanks = Array(startDow).fill(null);

  const cells: (CalendarDay | null)[] = [...leadingBlanks, ...schedule.map((d) => d)];

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Calendar className="w-5 h-5 text-water-600" />
          Calendario de Riego — desde hoy ({totalDays} días)
        </h3>
        <span className="badge-info">
          {irrigationDays.length} días de riego
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-4">
        {DAY_NAMES.map((name) => (
          <div key={name} className="text-center text-xs font-medium text-gray-500 dark:text-gray-400 py-1">
            {name}
          </div>
        ))}
        {cells.map((day, idx) =>
          day === null ? (
            <div key={`blank-${idx}`} className="p-2 rounded-lg" />
          ) : (
            <div
              key={day.day}
              className={`relative p-2 rounded-lg text-center text-sm ${
                day.irrigation_needed
                  ? 'bg-water-100 dark:bg-water-900/40 border-2 border-water-400'
                  : day.rainfall_mm > 0
                  ? 'bg-blue-50 dark:bg-blue-900/30'
                  : 'bg-gray-50 dark:bg-gray-900'
              }`}
            >
              <span className="font-medium">{day.day}</span>
              {day.irrigation_needed && (
                <Droplets className="w-3 h-3 text-water-600 mx-auto mt-1" />
              )}
              {day.rainfall_mm > 0 && !day.irrigation_needed && (
                <span className="text-xs text-blue-500 block">💧{day.rainfall_mm}</span>
              )}
              <div className="text-xs text-gray-400 mt-0.5">{day.etc_mm}mm</div>
            </div>
          )
        )}
      </div>

      <div className="flex gap-4 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-water-100 dark:bg-water-900/40 border-2 border-water-400 rounded" />
          <span className="text-gray-600 dark:text-gray-400">Día de riego</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-blue-50 dark:bg-blue-900/30 rounded" />
          <span className="text-gray-600 dark:text-gray-400">Lluvia esperada</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-gray-50 dark:bg-gray-900 rounded" />
          <span className="text-gray-600 dark:text-gray-400">Sin riego</span>
        </div>
      </div>
    </div>
  );
}
