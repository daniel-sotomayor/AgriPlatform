import { Link } from 'react-router-dom';
import { ArrowLeft, Shield, Download, Trash2 } from 'lucide-react';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link
            to="/login"
            className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-primary-600"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver
          </Link>
          <span className="flex items-center gap-2 font-semibold text-primary-700 dark:text-primary-300">
            <Shield className="w-5 h-5" />
            AgriPlatform
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="card">
          <h1 className="text-2xl font-bold">Política de privacidad</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Última actualización: 8 de octubre de 2026
          </p>
        </div>

        <div className="card space-y-4 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
          <section>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              1. Responsable del tratamiento
            </h2>
            <p>
              AgriPlatform es una plataforma de servicios agrícolas inteligentes. Al crear una
              cuenta o usar la plataforma usted confía sus datos personales a este servicio.
            </p>
          </section>

          <section>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              2. Datos que recopilamos
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Cuenta:</strong> correo electrónico, nombre completo y, opcionalmente,
                teléfono. La contraseña se guarda cifrada (hash) y nunca en texto plano.
              </li>
              <li>
                <strong>Parcelas:</strong> nombre, ubicación geográfica (polígono), cultivo, tipo
                de suelo y prácticas de riego que usted registra.
              </li>
              <li>
                <strong>Pagos:</strong> solo la marca de la tarjeta, los últimos 4 dígitos, el
                titular y el vencimiento; nunca guardamos el número completo ni el CVV. Los
                pagos cripto registran la dirección de destino y la red usada.
              </li>
              <li>
                <strong>Uso del servicio:</strong> preferencias (tema, unidades, idioma),
                cálculos y alertas generadas a partir de sus parcelas.
              </li>
              <li>
                <strong>Almacenamiento local:</strong> usamos <code>localStorage</code> en su
                navegador para la sesión (token), el tema y las preferencias. No usamos cookies
                propias de publicidad ni de seguimiento.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              3. Con quién se comparten
            </h2>
            <p>
              Sus datos se procesan en la infraestructura de la plataforma (alojamiento en
              Render) y se consultan APIs externas públicas y gratuitas para calcular
              pronósticos y recomendaciones (Open-Meteo, World Bank/FAO, SoilGrids, USDA, NASA,
              Sentinel-2) enviando únicamente coordenadas geográficas, no su identidad. Si usa
              «Continuar con Google», su navegador carga el script de Google y Google aplica su
              propia política. <strong>No vendemos ni cedemos sus datos a terceros con fines
              comerciales.</strong>
            </p>
          </section>

          <section>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              4. Finalidad y base del tratamiento
            </h2>
            <p>
              Tratamos sus datos para prestar el servicio (parcelas, clima, alertas, riego,
              planificación), gestionar su cuenta y suscripción y enviarle las alertas que usted
              ha habilitado. La base es la ejecución del contrato de uso de la plataforma y su
              consentimiento al registrarse o activar alertas opcionales.
            </p>
          </section>

          <section>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              5. Conservación
            </h2>
            <p>
              Sus datos se conservan mientras su cuenta esté activa. Puede eliminar su cuenta en
              cualquier momento desde <em>Mi cuenta → Eliminar cuenta</em> (se requiere su
              contraseña); la eliminación es definitiva y elimina también sus parcelas.
            </p>
          </section>

          <section>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              6. Sus derechos
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Acceso y portabilidad:</strong> descargue todos sus datos en JSON desde{' '}
                <em>Mi Perfil → Descargar mis datos</em>.
              </li>
              <li>
                <strong>Rectificación:</strong> corrija su nombre o teléfono en{' '}
                <em>Configuración</em>.
              </li>
              <li>
                <strong>Supresión:</strong> elimine su cuenta y sus datos tal como se describe
                arriba.
              </li>
              <li>
                <strong>Oposición y revocación:</strong> puede dejar de usar la plataforma en
                cualquier momento; el consentimiento para alertas opcionales se retira
                desactivándolas en <em>Configuración</em>.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              7. Cómo descargar o borrar sus datos
            </h2>
            <p className="flex items-start gap-2">
              <Download className="w-4 h-4 mt-0.5 text-primary-600 shrink-0" />
              <span>
                <strong>Exportar:</strong> Mi Perfil → «Descargar mis datos (JSON)», un archivo
                con su cuenta, parcelas, tarjetas (últimos 4 dígitos) y pagos.
              </span>
            </p>
            <p className="flex items-start gap-2 mt-2">
              <Trash2 className="w-4 h-4 mt-0.5 text-red-500 shrink-0" />
              <span>
                <strong>Borrar:</strong> Mi cuenta → «Eliminar cuenta», de forma permanente e
                inmediata.
              </span>
            </p>
          </section>

          <section>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              8. Menores de edad
            </h2>
            <p>El servicio está dirigido a mayores de 18 años; no recopilamos datos de menores.</p>
          </section>

          <section>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              9. Cambios en esta política
            </h2>
            <p>
              Publicaremos cualquier cambio relevante en esta página con su fecha de
              actualización.
            </p>
          </section>

          <section className="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 p-4 text-amber-900 dark:text-amber-200">
            <p className="font-semibold mb-1">Nota legal</p>
            <p>
              Este es un texto base informativo pendiente de revisión por asesoría legal
              conforme a la normativa aplicable de protección de datos (incluida la Ley
              Orgánica de Protección de Datos de Carácter Personal de Venezuela) antes de
              considerarse documento jurídico definitivo.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
