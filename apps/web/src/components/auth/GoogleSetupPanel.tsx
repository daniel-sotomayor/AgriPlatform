import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, Mail } from 'lucide-react';
import { useAuthStore, GoogleSetupPending } from '@/stores/authStore';
import PhoneInput, { E164_REGEX } from '@/components/auth/PhoneInput';
import PaymentStep from '@/components/payment/PaymentStep';
import toast from 'react-hot-toast';

function axiosMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data;
  const message = data?.message;
  if (Array.isArray(message) && message.length > 0) return String(message[0]);
  if (typeof message === 'string' && message) return message;
  return fallback;
}

export default function GoogleSetupPanel() {
  const { googleSetup, completeGoogleSetup, cancelGoogleSetup, isLoading } = useAuthStore();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [stage, setStage] = useState<'setup' | 'payment'>('setup');
  const [savedProfile, setSavedProfile] = useState<GoogleSetupPending['profile'] | null>(null);
  const navigate = useNavigate();

  if (stage === 'setup' && !googleSetup) return null;
  const profile = savedProfile || googleSetup?.profile || null;
  if (!profile) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Las contraseñas no coinciden');
      return;
    }
    if (!E164_REGEX.test(phone)) {
      toast.error('Selecciona tu país y escribe el número sin código de país, p. ej. 4242987214');
      return;
    }
    try {
      const pending = googleSetup;
      await completeGoogleSetup(password, phone);
      toast.success('¡Cuenta creada!');
      // Siguiente paso: método de pago opcional
      if (pending) setSavedProfile(pending.profile);
      setStage('payment');
    } catch (error) {
      toast.error(axiosMessage(error, 'No se pudo completar el registro'));
    }
  };

  if (stage === 'payment') {
    return <PaymentStep onDone={() => navigate('/')} />;
  }

  const initials = (profile.full_name || profile.email || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div>
      <h2 className="text-xl font-semibold text-gray-900 mb-2">Completa tu registro</h2>
      <p className="text-sm text-gray-500 mb-5">
        Hola <span className="font-medium text-gray-700">{profile.full_name}</span>. Para terminar
        de crear tu cuenta, elige una contraseña y agrega tu número de teléfono.
      </p>

      <div className="flex items-center gap-3 p-3 mb-5 bg-primary-50 rounded-xl border border-primary-100">
        {profile.avatar ? (
          <img
            src={profile.avatar}
            alt={profile.full_name}
            className="w-10 h-10 rounded-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center text-sm font-semibold">
            {initials}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{profile.full_name}</p>
          <p className="text-xs text-gray-500 truncate flex items-center gap-1">
            <Mail className="w-3 h-3 shrink-0" />
            {profile.email}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Contraseña</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field pr-10"
              placeholder="Mínimo 6 caracteres"
              minLength={6}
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

        <div>
          <label className="label">Confirmar Contraseña</label>
          <input
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="input-field"
            placeholder="Repite tu contraseña"
            minLength={6}
            required
          />
        </div>

        <div>
          <PhoneInput onChange={setPhone} />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full btn-primary py-3 disabled:opacity-50"
        >
          {isLoading ? 'Guardando...' : 'Crear cuenta'}
        </button>
      </form>

      <button
        type="button"
        onClick={cancelGoogleSetup}
        className="w-full mt-4 flex items-center justify-center gap-2 text-sm text-gray-500 hover:text-gray-700"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver a iniciar sesión
      </button>
    </div>
  );
}
