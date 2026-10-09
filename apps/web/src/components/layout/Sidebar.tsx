import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Map,
  Droplets,
  Cloud,
  Bell,
  Settings,
  Sprout,
  BarChart3,
  BookOpen,
  HelpCircle,
  Globe,
  Mountain,
  Layers,
} from 'lucide-react';
import { useAlertStore } from '@/stores/alertStore';
import { useAuthStore } from '@/stores/authStore';
import { planDef } from '@/lib/plans';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Mis Parcelas', href: '/parcels', icon: Map },
  { name: 'Agua y Riego', href: '/irrigation', icon: Droplets },
  { name: 'Conservación de Suelos', href: '/soil-conservation', icon: Mountain },
  { name: 'Pronósticos', href: '/weather', icon: Cloud },
  { name: 'Salud Cultivos', href: '/crop-health', icon: Sprout },
  { name: 'Análisis', href: '/analytics', icon: BarChart3 },
  { name: 'Plan Territorial', href: '/territorial', icon: Globe },
  { name: 'Capas GIS', href: '/layers', icon: Layers },
  { name: 'Alertas', href: '/alerts', icon: Bell },
  { name: 'Noticias', href: '/news', icon: BookOpen },
];

const secondaryNav = [
  { name: 'Configuración', href: '/settings', icon: Settings },
  { name: 'Ayuda', href: '/help', icon: HelpCircle },
];

interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ open = false, onClose }: SidebarProps) {
  const unreadCount = useAlertStore((s) => s.unreadCount);
  const navigate = useNavigate();
  const plan = useAuthStore((s) => s.user?.plan || 'free');
  const planInfo = planDef(plan);
  const isFree = plan === 'free';
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed left-0 top-0 z-40 w-64 h-screen bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transition-transform duration-200 ease-out md:translate-x-0 ${
          open ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
      <div className="flex items-center gap-2 px-6 py-5 border-b border-gray-200 dark:border-gray-700">
        <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
          <Droplets className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-gray-100">AgriPlatform</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">Servicios Agrícolas</p>
        </div>
      </div>

      <nav className="flex flex-col h-[calc(100vh-73px)] px-3 py-4 overflow-y-auto">
        <div className="flex-1 space-y-1">
          {navigation.map((item) => (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                isActive ? 'sidebar-link-active' : 'sidebar-link'
              }
              end={item.href === '/'}
              onClick={onClose}
            >
              <item.icon className="w-5 h-5" />
              <span>{item.name}</span>
              {item.name === 'Alertas' && unreadCount > 0 && (
                <span className="ml-auto bg-red-100 dark:bg-red-900/40 text-red-600 text-xs font-medium px-2 py-0.5 rounded-full">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </div>

        <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4 space-y-1">
          {secondaryNav.map((item) => (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                isActive ? 'sidebar-link-active' : 'sidebar-link'
              }
              onClick={onClose}
            >
              <item.icon className="w-5 h-5" />
              <span>{item.name}</span>
            </NavLink>
          ))}
        </div>

        <div className="mt-4 p-4 bg-primary-50 dark:bg-primary-900/30 rounded-xl" data-testid="sidebar-plan-card">
          <p className="text-sm font-medium text-primary-800 dark:text-primary-200" data-testid="sidebar-plan-name">
            Plan {planInfo.name}
          </p>
          <p className="text-xs text-primary-600 mt-1">
            {isFree ? '3 parcelas, datos básicos' : planInfo.tagline}
          </p>
          <button
            className="mt-2 w-full bg-primary-600 text-white text-sm py-2 rounded-lg hover:bg-primary-700"
            onClick={() => navigate('/settings')}
            data-testid="sidebar-upgrade-btn"
          >
            {isFree ? 'Actualizar Plan' : 'Ver mi plan'}
          </button>
        </div>
      </nav>
      </aside>
    </>
  );
}
