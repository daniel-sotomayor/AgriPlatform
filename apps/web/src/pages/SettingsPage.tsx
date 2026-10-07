import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { authAPI, paymentAPI, paymentsAPI } from '@/services/api';
import PaymentMethodForm from '@/components/payment/PaymentMethodForm';
import { planDef } from '@/lib/plans';
import {
  User,
  Bell,
  Globe,
  Shield,
  CreditCard,
  Save,
  Key,
  Eye,
  EyeOff,
  CheckCircle,
  Trash2,
  Plus,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { useThemeStore } from '@/stores/themeStore';
import toast from 'react-hot-toast';

interface PaymentMethod {
  id: string;
  brand: string;
  last4: string;
  exp_month: number;
  exp_year: number;
  holder: string;
  is_default: boolean;
}

interface Settings {
  fullName: string;
  email: string;
  phone: string;
  language: string;
  units: 'metric' | 'imperial';
  notifications: {
    irrigation: boolean;
    forecast: boolean;
    frost: boolean;
    news: boolean;
  };
}

const DEFAULT_SETTINGS: Settings = {
  fullName: '',
  email: '',
  phone: '',
  language: 'es',
  units: 'metric',
  notifications: {
    irrigation: true,
    forecast: true,
    frost: true,
    news: false,
  },
};

function loadSettings(user: any): Settings {
  try {
    const stored = localStorage.getItem('userSettings');
    if (stored) {
      const parsed = JSON.parse(stored);
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        fullName: user?.full_name || parsed.fullName || '',
        email: user?.email || parsed.email || '',
        phone: user?.phone || parsed.phone || '',
        notifications: { ...DEFAULT_SETTINGS.notifications, ...parsed.notifications },
      };
    }
  } catch {}
  return {
    ...DEFAULT_SETTINGS,
    fullName: user?.full_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  };
}

export default function SettingsPage() {
  const { user, logout } = useAuthStore();
  const { mode: themeMode, setMode: setThemeMode } = useThemeStore();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current: '',
    new: '',
    confirm: '',
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [hasPassword, setHasPassword] = useState<boolean>(user?.has_password ?? true);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [userPlan, setUserPlan] = useState<string>(user?.plan || 'free');
  const [planExpires, setPlanExpires] = useState<string | null>(user?.plan_expires_at || null);

  const loadPaymentMethods = () => {
    paymentAPI
      .list()
      .then((r) => setPaymentMethods(r.data || []))
      .catch(() => {});
  };

  const removePaymentMethod = async (id: string) => {
    try {
      await paymentAPI.remove(id);
      toast.success('Método de pago eliminado');
      loadPaymentMethods();
    } catch (error) {
      toast.error('No se pudo eliminar el método de pago');
    }
  };

  useEffect(() => {
    setSettings(loadSettings(user));
    if (typeof user?.has_password === 'boolean') setHasPassword(user.has_password);
    // Refresca si la cuenta tiene contraseña local (para cuentas Google
    // antiguas cuya sesión se guardó antes de existir este campo)
    authAPI
      .getProfile()
      .then((r) => {
        const d = r.data || {};
        if (typeof d.has_password === 'boolean') setHasPassword(d.has_password);
        if (d.plan) setUserPlan(d.plan);
        setPlanExpires(d.plan_expires_at ?? null);
        setSettings((prev) => ({
          ...prev,
          fullName: d.full_name || prev.fullName,
          phone: d.phone ?? prev.phone,
        }));
      })
      .catch(() => {});
    loadPaymentMethods();
  }, [user]);

  const startCheckout = async (plan: 'pro' | 'business') => {
    try {
      const r = await paymentsAPI.createIntent(plan);
      navigate(`/checkout/${r.data.id}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'No se pudo iniciar el pago');
    }
  };

  const saveSettings = async () => {
    try {
      const fullName = settings.fullName.trim();
      const payload: { full_name?: string; phone?: string } = {
        phone: settings.phone.trim(),
      };
      if (fullName) payload.full_name = fullName;
      const r = await authAPI.updateProfile(payload);
      const updated = r.data || {};
      localStorage.setItem('userSettings', JSON.stringify(settings));
      if (user) {
        const updatedUser = { ...user, full_name: updated.full_name ?? user.full_name, phone: updated.phone ?? null };
        localStorage.setItem('user', JSON.stringify(updatedUser));
        useAuthStore.setState({ user: updatedUser });
      }
      setSaved(true);
      toast.success('Configuración guardada');
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      toast.error('No se pudo guardar la configuración');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.new !== passwordForm.confirm) {
      toast.error('Las contraseñas no coinciden');
      return;
    }
    if (passwordForm.new.length < 8 || !/^(?=.*[A-Za-z])(?=.*\d)/.test(passwordForm.new)) {
      toast.error('La contraseña debe tener mínimo 8 caracteres con letra y número');
      return;
    }
    try {
      await authAPI.changePassword({
        current_password: passwordForm.current,
        new_password: passwordForm.new,
      });
      setPasswordForm({ current: '', new: '', confirm: '' });
      setPasswordSaved(true);
      toast.success('Contraseña actualizada');
      setTimeout(() => setPasswordSaved(false), 2000);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'No se pudo cambiar la contraseña';
      toast.error(Array.isArray(msg) ? msg.join(', ') : String(msg));
    }
  };

  const deleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasPassword && !deletePassword) {
      toast.error('Ingresa tu contraseña para eliminar la cuenta');
      return;
    }
    if (!hasPassword && deleteConfirmText.trim().toUpperCase() !== 'ELIMINAR') {
      toast.error('Escribe ELIMINAR para confirmar');
      return;
    }
    const confirmed = window.confirm(
      '¿Seguro que quieres eliminar tu cuenta? Se borrarán tus parcelas y datos. Esta acción no se puede deshacer.',
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      await authAPI.deleteAccount(hasPassword ? deletePassword : undefined);
      toast.success('Tu cuenta ha sido eliminada');
      logout();
      navigate('/login');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'No se pudo eliminar la cuenta';
      toast.error(Array.isArray(msg) ? msg.join(', ') : String(msg));
    } finally {
      setDeleting(false);
    }
  };

  const updateSetting = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const updateNotification = (key: keyof Settings['notifications'], value: boolean) => {
    setSettings((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, [key]: value },
    }));
    setSaved(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Configuración</h1>
          <p className="text-gray-600 dark:text-gray-400">Administra tu cuenta y preferencias</p>
        </div>
        <button onClick={saveSettings} className="btn-primary flex items-center gap-2">
          {saved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {saved ? 'Guardado' : 'Guardar Cambios'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="card" data-testid="personal-info-card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <User className="w-5 h-5" />
              Información Personal
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Nombre Completo</label>
                  <input
                    type="text"
                    value={settings.fullName}
                    onChange={(e) => updateSetting('fullName', e.target.value)}
                    className="input-field"
                    placeholder="Tu nombre completo"
                  />
                </div>
                <div>
                  <label className="label">Teléfono</label>
                  <input
                    type="tel"
                    value={settings.phone}
                    onChange={(e) => updateSetting('phone', e.target.value)}
                    className="input-field"
                    placeholder="+57 300 123 4567"
                    data-testid="settings-phone-input"
                  />
                </div>
              </div>
              <div>
                <label className="label">Correo Electrónico</label>
                <input
                  type="email"
                  value={settings.email}
                  readOnly
                  className="input-field bg-gray-50 dark:bg-gray-900 cursor-not-allowed"
                  title="El correo no se puede cambiar"
                  data-testid="settings-email-input"
                />
                <p className="text-xs text-gray-400 mt-1">
                  El correo no se puede cambiar desde aquí
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <button
              type="button"
              onClick={() => setShowPasswordForm(!showPasswordForm)}
              className="w-full flex items-center justify-between gap-2 group"
              data-testid="password-toggle"
              aria-expanded={showPasswordForm}
            >
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Key className="w-5 h-5" />
                Cambiar Contraseña
              </h2>
              <span className="text-sm text-primary-600 flex items-center gap-1 group-hover:text-primary-700 dark:text-primary-300">
                {showPasswordForm ? 'Ocultar' : 'Mostrar'}
                {showPasswordForm ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>
            {showPasswordForm && (
              <form onSubmit={changePassword} className="space-y-4 mt-4" data-testid="password-form">
                <div>
                  <label className="label">Contraseña Actual</label>
                  <div className="relative">
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={passwordForm.current}
                      onChange={(e) => setPasswordForm({ ...passwordForm, current: e.target.value })}
                      className="input-field pr-10"
                      required
                      data-testid="password-current"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords(!showPasswords)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                    >
                      {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Nueva Contraseña</label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={passwordForm.new}
                      onChange={(e) => setPasswordForm({ ...passwordForm, new: e.target.value })}
                      className="input-field"
                      required
                      minLength={8}
                      pattern="(?=.*[A-Za-z])(?=.*\d).{8,}"
                      title="Mínimo 8 caracteres, con letra y número"
                      data-testid="password-new"
                    />
                  </div>
                  <div>
                    <label className="label">Confirmar Contraseña</label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={passwordForm.confirm}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
                      className="input-field"
                      required
                      minLength={8}
                      pattern="(?=.*[A-Za-z])(?=.*\d).{8,}"
                      title="Mínimo 8 caracteres, con letra y número"
                      data-testid="password-confirm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="btn-primary flex items-center gap-2"
                  data-testid="password-submit"
                >
                  {passwordSaved ? <CheckCircle className="w-4 h-4" /> : <Key className="w-4 h-4" />}
                  {passwordSaved ? 'Actualizada' : 'Cambiar Contraseña'}
                </button>
              </form>
            )}
          </div>

          <div className="card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Notificaciones
            </h2>
            <div className="space-y-3">
              {[
                { key: 'irrigation' as const, label: 'Alertas de riego', description: 'Recibe avisos cuando tus cultivos necesiten agua' },
                { key: 'forecast' as const, label: 'Pronósticos', description: 'Actualizaciones diarias del clima' },
                { key: 'frost' as const, label: 'Alertas de helada', description: 'Aviso antes de temperaturas críticas' },
                { key: 'news' as const, label: 'Noticias del campo', description: 'Nuevos artículos y guías' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={settings.notifications[item.key]}
                    onChange={(e) => updateNotification(item.key, e.target.checked)}
                    className="mt-1"
                  />
                  <div>
                    <p className="font-medium">{item.label}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{item.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="card border border-red-200 dark:border-red-800" data-testid="delete-account-card">
            <h2 className="text-lg font-semibold mb-2 flex items-center gap-2 text-red-600">
              <Trash2 className="w-5 h-5" />
              Zona de Peligro
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Eliminar tu cuenta borra permanentemente tu usuario, tus parcelas y todos tus
              datos asociados. <span className="font-medium text-red-600">Esta acción no se puede deshacer.</span>
            </p>
            <form onSubmit={deleteAccount} className="space-y-3">
              <div>
                <label className="label">
                  {hasPassword ? 'Contraseña actual' : 'Confirmación'}
                </label>
                {hasPassword ? (
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    className="input-field"
                    placeholder="Tu contraseña actual"
                    required
                    data-testid="delete-account-password"
                  />
                ) : (
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    className="input-field"
                    placeholder="Escribe ELIMINAR"
                    autoComplete="off"
                    required
                    data-testid="delete-account-confirm"
                  />
                )}
              </div>
              <button
                type="submit"
                disabled={deleting}
                className="w-full py-2.5 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2"
                data-testid="delete-account-submit"
              >
                <Trash2 className="w-4 h-4" />
                {deleting ? 'Eliminando...' : 'Eliminar mi cuenta'}
              </button>
            </form>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card" data-testid="appearance-card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              {themeMode === 'dark' ? (
                <Moon className="w-5 h-5" />
              ) : themeMode === 'light' ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Monitor className="w-5 h-5" />
              )}
              Apariencia
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'light', label: 'Claro', icon: Sun },
                  { id: 'dark', label: 'Oscuro', icon: Moon },
                  { id: 'system', label: 'Sistema', icon: Monitor },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setThemeMode(opt.id)}
                  data-testid={`theme-option-${opt.id}`}
                  className={`flex flex-col items-center gap-1.5 py-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                    themeMode === opt.id
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 dark:bg-primary-900/30 dark:text-primary-300'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400 dark:hover:border-gray-600 dark:hover:bg-gray-800'
                  }`}
                >
                  <opt.icon className="w-5 h-5" />
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-3" data-testid="theme-hint">
              {themeMode === 'system'
                ? 'Sigue la preferencia de tu sistema operativo.'
                : themeMode === 'dark'
                  ? 'Modo oscuro activado.'
                  : 'Modo claro activado.'}
            </p>
          </div>

          <div className="card" data-testid="payment-methods-card">
            <h2 className="text-lg font-semibold mb-1 flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              Métodos de pago
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Modo demostración · sin cobros reales · sólo se guarda la marca y los últimos 4
              dígitos
            </p>

            {paymentMethods.length === 0 && !showPaymentForm && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4" data-testid="payment-methods-empty">
                No hay métodos de pago guardados.
              </p>
            )}

            <div className="space-y-2 mb-4">
              {paymentMethods.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                  data-testid="payment-method-item"
                >
                  <span className="text-[10px] font-bold bg-gray-900 text-white px-2 py-1 rounded uppercase">
                    {m.brand}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                      •••• {m.last4}
                      <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                        {String(m.exp_month).padStart(2, '0')}/{m.exp_year}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{m.holder}</p>
                  </div>
                  {m.is_default && (
                    <span className="text-[10px] font-semibold text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-900/30 px-2 py-1 rounded">
                      Principal
                    </span>
                  )}
                  <button
                    onClick={() => removePaymentMethod(m.id)}
                    className="text-gray-400 hover:text-red-500"
                    aria-label="Eliminar método de pago"
                    data-testid="payment-method-delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {!showPaymentForm ? (
              <button
                onClick={() => setShowPaymentForm(true)}
                className="w-full py-2.5 border-2 border-dashed border-gray-300 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:border-primary-400 hover:text-primary-600 flex items-center justify-center gap-2"
                data-testid="payment-add-toggle"
              >
                <Plus className="w-4 h-4" />
                Agregar método de pago
              </button>
            ) : (
              <PaymentMethodForm
                onSuccess={() => {
                  setShowPaymentForm(false);
                  loadPaymentMethods();
                }}
                testIdPrefix="setcard"
              />
            )}
          </div>

          <div className="card" data-testid="plan-card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              Plan Actual
            </h2>
            <div className="bg-primary-50 dark:bg-primary-900/30 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <p className="text-primary-800 dark:text-primary-200 font-semibold" data-testid="current-plan-name">
                  Plan {planDef(userPlan).name}
                </p>
                <span
                  data-testid="current-plan-badge"
                  className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    userPlan === 'free'
                      ? 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                      : 'bg-primary-600 text-white'
                  }`}
                >
                  {userPlan === 'free' ? 'GRATIS' : 'ACTIVO'}
                </span>
              </div>
              <p className="text-primary-600 text-sm mt-1" data-testid="current-plan-price">
                {planDef(userPlan).price}
                {planDef(userPlan).period} · {planDef(userPlan).tagline}
              </p>
              {planExpires && (
                <p className="text-xs text-primary-500 mt-1" data-testid="current-plan-expires">
                  Activo hasta {new Date(planExpires).toLocaleDateString('es-VE')}
                </p>
              )}
              <ul className="text-sm text-primary-700 dark:text-primary-300 mt-3 space-y-1">
                {planDef(userPlan).features.map((f) => (
                  <li key={f}>✓ {f}</li>
                ))}
              </ul>
              {userPlan === 'free' ? (
                <button
                  className="btn-primary w-full mt-4"
                  data-testid="upgrade-plan-btn"
                  onClick={() => startCheckout('pro')}
                >
                  Actualizar a Pro
                </button>
              ) : userPlan === 'pro' ? (
                <button
                  className="btn-primary w-full mt-4"
                  data-testid="upgrade-plan-btn"
                  onClick={() => startCheckout('business')}
                >
                  Pasar a Empresarial
                </button>
              ) : (
                <p className="text-xs text-primary-500 text-center mt-4" data-testid="upgrade-plan-btn">
                  Tu plan Empresarial está activo ✓
                </p>
              )}
            </div>
          </div>

          <div className="card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Globe className="w-5 h-5" />
              Idioma y Unidades
            </h2>
            <div className="space-y-3">
              <div>
                <label className="label">Idioma</label>
                <select
                  value={settings.language}
                  onChange={(e) => updateSetting('language', e.target.value)}
                  className="input-field"
                >
                  <option value="es">Español</option>
                  <option value="en">English</option>
                  <option value="pt">Português</option>
                </select>
              </div>
              <div>
                <label className="label">Unidades</label>
                <select
                  value={settings.units}
                  onChange={(e) => updateSetting('units', e.target.value as 'metric' | 'imperial')}
                  className="input-field"
                >
                  <option value="metric">Métrico (mm, °C, m/s)</option>
                  <option value="imperial">Imperial (in, °F, mph)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Seguridad
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <span className="text-gray-600 dark:text-gray-400">Autenticación</span>
                <span className="font-medium text-green-600">JWT Activa</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <span className="text-gray-600 dark:text-gray-400">Último acceso</span>
                <span className="font-medium">{new Date().toLocaleDateString('es')}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <span className="text-gray-600 dark:text-gray-400">Sesión</span>
                <span className="font-medium text-green-600">Activa</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
