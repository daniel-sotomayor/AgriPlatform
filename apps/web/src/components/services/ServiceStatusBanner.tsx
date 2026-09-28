import { useState, useEffect } from 'react';
import { Wifi, WifiOff, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import { checkAllServices, ServiceStatus } from '@/services/serviceStatus';

export default function ServiceStatusBanner() {
  const [statuses, setStatuses] = useState<ServiceStatus[]>([]);
  const [checking, setChecking] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);

  const check = async () => {
    setChecking(true);
    const results = await checkAllServices();
    setStatuses(results);
    setLastCheck(new Date());
    setChecking(false);
  };

  useEffect(() => {
    check();
    const interval = setInterval(check, 60000);
    return () => clearInterval(interval);
  }, []);

  const onlineCount = statuses.filter((s) => s.status === 'online').length;
  const allOnline = onlineCount === statuses.length && statuses.length > 0;

  if (statuses.length === 0) return null;

  return (
    <div
      className={`mx-4 mt-2 rounded-xl border transition-all ${
        allOnline
          ? 'bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800'
          : onlineCount > 0
          ? 'bg-yellow-50 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800'
          : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800'
      }`}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-sm"
      >
        <div className="flex items-center gap-2 min-w-0">
          {allOnline ? (
            <Wifi className="w-4 h-4 text-green-600 shrink-0" />
          ) : (
            <WifiOff className="w-4 h-4 text-red-500 shrink-0" />
          )}
          <span className={`font-medium truncate ${allOnline ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`}>
            {allOnline
              ? 'Todos los servicios conectados'
              : `${onlineCount}/${statuses.length} servicios activos`}
          </span>
          {lastCheck && (
            <span className="text-xs text-gray-400 hidden sm:inline shrink-0">
              {lastCheck.toLocaleTimeString('es')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span
            onClick={(e) => {
              e.stopPropagation();
              check();
            }}
            className="p-1 hover:bg-white dark:hover:bg-gray-700/50 rounded"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-gray-500 dark:text-gray-400 ${checking ? 'animate-spin' : ''}`} />
          </span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-gray-500 dark:text-gray-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-500 dark:text-gray-400" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-3 space-y-1.5">
          {statuses.map((svc) => (
            <div key={svc.name} className="flex items-center justify-between text-xs py-1 px-2 bg-white dark:bg-gray-800/60 rounded-lg">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    svc.status === 'online' ? 'bg-green-500' : svc.status === 'checking' ? 'bg-yellow-500 animate-pulse' : 'bg-red-500'
                  }`}
                />
                <span className="text-gray-700 dark:text-gray-300">{svc.name}</span>
              </div>
              <span className="text-gray-400">:{svc.port}</span>
            </div>
          ))}
          {!allOnline && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
              Ejecuta <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">iniciar.bat</code> para levantar los servicios
            </p>
          )}
        </div>
      )}
    </div>
  );
}
