import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Droplets, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import GoogleLoginButton from '@/components/auth/GoogleLoginButton';
import GoogleSetupPanel from '@/components/auth/GoogleSetupPanel';
import PaymentStep from '@/components/payment/PaymentStep';
import PlanPicker from '@/components/plans/PlanPicker';
import { authAPI } from '@/services/api';
import { PlanDef } from '@/lib/plans';
import toast from 'react-hot-toast';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [stage, setStage] = useState<'account' | 'plan' | 'payment'>('account');
  const [savingPlan, setSavingPlan] = useState(false);
  const { register, loginWithGoogle, isLoading, googleSetup } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await register(email, password, fullName);
      // Cuenta creada → siguiente paso: elegir plan
      setStage('plan');
    } catch (error) {
      toast.error('Error al crear cuenta');
    }
  };

  const handlePlan = async (plan: PlanDef) => {
    setSavingPlan(true);
    try {
      await authAPI.updatePlan(plan.id);
      if (plan.id === 'free') {
        toast.success('¡Cuenta creada! Plan Gratuito activado');
        navigate('/');
      } else {
        // Plan de pago → paso siguiente: datos de pago
        setStage('payment');
      }
    } catch (error) {
      toast.error('No se pudo guardar el plan');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleGoogleLogin = async (credential: string) => {
    try {
      await loginWithGoogle(credential);
      // Primera vez con Google: falta contraseña y teléfono →
      // GoogleSetupPanel reemplaza el formulario automáticamente.
      if (useAuthStore.getState().googleSetup) return;
      toast.success('¡Cuenta creada con Google!');
      navigate('/');
    } catch (error) {
      toast.error('No se pudo registrar con Google');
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
          <p className="text-gray-600 dark:text-gray-400 mt-2">Crea tu cuenta gratuita</p>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
          {stage === 'plan' ? (
            <PlanPicker onSelect={handlePlan} loading={savingPlan} />
          ) : stage === 'payment' ? (
            <PaymentStep onDone={() => navigate('/')} />
          ) : googleSetup ? (
            <GoogleSetupPanel onSetupDone={() => setStage('plan')} />
          ) : (
            <>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-6">Registrarse</h2>

              <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Nombre Completo</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-field"
                placeholder="Juan Pérez"
                required
              />
            </div>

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
                  placeholder="Mínimo 8 caracteres"
                  minLength={8}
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
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full btn-primary py-3 disabled:opacity-50"
            >
              {isLoading ? 'Creando cuenta...' : 'Crear Cuenta'}
            </button>
          </form>

          <GoogleLoginButton onSuccess={handleGoogleLogin} mode="signup" />

          <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
            ¿Ya tienes cuenta?{' '}
            <Link to="/login" className="text-primary-600 hover:text-primary-700 dark:hover:text-primary-300 dark:text-primary-300 font-medium">
              Inicia sesión
            </Link>
          </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
