import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Droplets, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import GoogleLoginButton from '@/components/auth/GoogleLoginButton';
import GoogleSetupPanel from '@/components/auth/GoogleSetupPanel';
import PaymentStep from '@/components/payment/PaymentStep';
import toast from 'react-hot-toast';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [stage, setStage] = useState<'account' | 'payment'>('account');
  const { register, loginWithGoogle, isLoading, googleSetup } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await register(email, password, fullName);
      // Cuenta creada → paso opcional de método de pago
      setStage('payment');
    } catch (error) {
      toast.error('Error al crear cuenta');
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
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-water-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Droplets className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">AgriPlatform</h1>
          <p className="text-gray-600 mt-2">Crea tu cuenta gratuita</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          {googleSetup ? (
            <GoogleSetupPanel />
          ) : stage === 'payment' ? (
            <PaymentStep onDone={() => navigate('/')} />
          ) : (
            <>
              <h2 className="text-xl font-semibold text-gray-900 mb-6">Registrarse</h2>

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
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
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

          <p className="mt-6 text-center text-sm text-gray-500">
            ¿Ya tienes cuenta?{' '}
            <Link to="/login" className="text-primary-600 hover:text-primary-700 font-medium">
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
