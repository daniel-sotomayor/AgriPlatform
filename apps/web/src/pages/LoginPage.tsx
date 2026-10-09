import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Droplets, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import GoogleLoginButton from '@/components/auth/GoogleLoginButton';
import GoogleSetupPanel from '@/components/auth/GoogleSetupPanel';
import PlanPicker from '@/components/plans/PlanPicker';
import { authAPI, paymentsAPI } from '@/services/api';
import { PlanDef } from '@/lib/plans';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [stage, setStage] = useState<'auth' | 'plan'>('auth');
  const [savingPlan, setSavingPlan] = useState(false);
  const { login, loginWithGoogle, isLoading, googleSetup } = useAuthStore();
  const navigate = useNavigate();

  const handlePlan = async (plan: PlanDef) => {
    setSavingPlan(true);
    try {
      if (plan.id === 'free') {
        await authAPI.updatePlan('free');
        toast.success('Plan Gratuito activado');
        navigate('/dashboard');
      } else {
        // Pago cripto real: el plan se activa al confirmar el pago
        const r = await paymentsAPI.createIntent(plan.id as 'pro' | 'business');
        navigate(`/checkout/${r.data.id}`);
      }
    } catch (error) {
      toast.error('No se pudo iniciar el pago');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(email, password);
      toast.success('¡Bienvenido!');
      navigate('/dashboard');
    } catch (error) {
      toast.error('Credenciales inválidas');
    }
  };

  const handleGoogleLogin = async (credential: string) => {
    try {
      await loginWithGoogle(credential);
      // Primera vez con Google: queda pendiente de contraseña y teléfono
      // → el panel de GoogleSetupPanel reemplaza el formulario automáticamente.
      if (useAuthStore.getState().googleSetup) return;
      toast.success('¡Bienvenido con Google!');
      navigate('/dashboard');
    } catch (error) {
      toast.error('No se pudo iniciar sesión con Google');
    }
  };

  const demoLogin = async (role: string) => {
    const credentials: Record<string, { email: string; password: string }> = {
      daniel: { email: 'daniel@agriplatform.com', password: 'Daniel.123' },
      farmer: { email: 'farmer@example.com', password: 'farmer123' },
      admin: { email: 'admin@agricultural-platform.com', password: 'admin123' },
      government: { email: 'gov@example.com', password: 'gov123' },
    };
    const cred = credentials[role];
    setEmail(cred.email);
    setPassword(cred.password);
    try {
      await login(cred.email, cred.password);
      toast.success('¡Bienvenido!');
      navigate('/dashboard');
    } catch (error) {
      toast.error('Error al iniciar sesión');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-water-50 dark:from-gray-900 dark:to-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Droplets className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">AgriPlatform</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">Servicios Agrícolas Inteligentes</p>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
          {stage === 'plan' ? (
            <PlanPicker onSelect={handlePlan} loading={savingPlan} />
          ) : googleSetup ? (
            <GoogleSetupPanel onSetupDone={() => setStage('plan')} />
          ) : (
            <>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-6">Iniciar Sesión</h2>

              <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Correo Electrónico</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="tu@correo.com"
                required
              />
            </div>

            <div>
              <label className="label">Contraseña</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pr-10"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="text-right mt-1">
                <Link
                  to="/forgot-password"
                  className="text-xs text-primary-600 hover:text-primary-700 dark:text-primary-300 dark:hover:text-primary-200"
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full btn-primary py-3 disabled:opacity-50"
            >
              {isLoading ? 'Ingresando...' : 'Iniciar Sesión'}
            </button>
          </form>

          <GoogleLoginButton onSuccess={handleGoogleLogin} mode="continue" />

          {/* Acceso rápido demo: solo en desarrollo (vite dev). En el build
              de producción no se muestra: las cuentas demo se desactivan en
              el gateway cuando NODE_ENV=production. */}
          {import.meta.env.DEV && (
          <div className="mt-6">
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-3">Acceso rápido de demostración</p>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <button
                onClick={() => demoLogin('daniel')}
                className="px-3 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600"
              >
                Daniel (Agricultor)
              </button>
              <button
                onClick={() => demoLogin('farmer')}
                className="px-3 py-2 bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded-lg text-sm font-medium hover:bg-primary-100 dark:hover:bg-primary-900/40 dark:bg-primary-900/40"
              >
                Juan (Agricultor)
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => demoLogin('government')}
                className="px-3 py-2 bg-water-50 dark:bg-water-900/30 text-water-700 dark:text-water-300 rounded-lg text-sm font-medium hover:bg-water-100 dark:hover:bg-water-900/40 dark:bg-water-900/40"
              >
                Gobierno
              </button>
              <button
                onClick={() => demoLogin('admin')}
                className="px-3 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-200 dark:hover:bg-gray-600"
              >
                Admin
              </button>
            </div>
          </div>
          )}

          <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
            ¿No tienes cuenta?{' '}
            <Link to="/register" className="text-primary-600 hover:text-primary-700 dark:hover:text-primary-300 dark:text-primary-300 font-medium">
              Regístrate
            </Link>
          </p>
          <p className="mt-2 text-center text-xs text-gray-400 dark:text-gray-500">
            <Link to="/privacy" className="hover:text-gray-600 dark:hover:text-gray-300">
              Política de privacidad
            </Link>
          </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
