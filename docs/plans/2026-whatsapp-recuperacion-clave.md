# Plan: Verificación en dos pasos por WhatsApp (recuperación de contraseña)

> **Estado:** propuesta futura · **No implementado**
> **Fecha:** 2026-10-09
> **Fase propuesta:** Fase W (W1–W3), posterior a Fase D
> **Prioridad:** media-alta (experiencia de usuario en LATAM)

---

## 1. Objetivo

Cuando un usuario pierda su contraseña, el código de recuperación llegue **por WhatsApp**
a su número registrado (en lugar de — o además de — el enlace por correo), y pueda
completar el restablecimiento en **dos pasos**:

1. **Paso 1:** pide recuperar contraseña → recibe un **código de 6 dígitos** por WhatsApp.
2. **Paso 2:** ingresa el código + la nueva contraseña → contraseña restablecida.

Mantener el **correo como canal de respaldo** para usuarios sin teléfono o si el
envío por WhatsApp falla.

---

## 2. Estado actual (Fase D1, ya en producción)

### 2.1 Flujo hoy (solo correo)

```
POST /auth/forgot-password {email}
   → users.reset_token = randomBytes(32).hex   (64 hex, TTL 1 h, en claro)
   → EmailService.sendPasswordResetEmail()     (fire-and-forget, enlace)
   → responde 201 genérico (no revela si existe)

GET /reset-password?token=...                  (frontend lee el token de la URL)
POST /auth/reset-password {token, new_password}
   → valida token + expiración → bcrypt.hash → limpia token (un solo uso)
```

### 2.2 Piezas relevantes del código

| Pieza | Archivo | Detalle |
|---|---|---|
| Endpoints | `services/api-gateway/src/auth/auth.controller.ts` | `forgot-password` (L180, throttle 5/min), `reset-password` (L188, throttle 10/min) |
| Lógica | `services/api-gateway/src/auth/auth.service.ts` | `forgotPassword()` L248-261, `resetPassword()` L264-287, `newToken()` L289-291 |
| TTLs | ídem L29-31 | `VERIFICATION_TOKEN_TTL_MS = 24h`, `RESET_TOKEN_TTL_MS = 1h` |
| Email | `services/api-gateway/src/email/email.service.ts` | `isConfigured` + `safeSend` (jamás lanza) + `ConfigService` — **molde a replicar** |
| Entidad | `services/api-gateway/src/database/user.entity.ts` | `phone` E.164 (L31-32), `reset_token` (L60-61), `reset_expires_at` (L63-64) |
| DDL prod | `services/api-gateway/src/database/ensure-indexes.service.ts` | 10 sentencias idempotentes (`ADD COLUMN IF NOT EXISTS`) |
| Frontend | `apps/web/src/pages/ForgotPasswordPage.tsx` | hoy: email → pantalla "enlace enviado" |
| Frontend | `apps/web/src/pages/ResetPasswordPage.tsx` | hoy: lee `?token=` de la URL; sin input de código |
| API web | `apps/web/src/services/api.ts` L48-50 | `forgotPassword`, `resetPassword` |

### 2.3 Datos clave

- **Ya existe `users.phone` (E.164)**: el registro por email exige teléfono en el
  frontend (`RegisterPage.tsx`, `E164_REGEX`) y el alta Google también
  (`completeGoogleSetup`, comentario en `auth.service.ts:432-434`:
  *"listo para enviar códigos de verificación por SMS/WhatsApp"*).
  → **Base de datos lista**, no hace falta pedir el teléfono otra vez.
- **No existe ninguna integración de WhatsApp/SMS** en el proyecto (0 dependencias,
  0 código). Habrá que crearla.
- **Redis está deshabilitado en prod** (`REDIS_HOST=disabled` en `render.yaml`) →
  el OTP debe vivir en **columnas de `users`**, igual que hoy el token.
- **`ValidationPipe({whitelist, forbidNonWhitelisted})`** en `main.ts` → todo campo
  nuevo de DTO debe declararse explícitamente o la petición se rechaza.
- **Usuarios demo/antiguos pueden tener `phone = null`** → fallback a correo.

---

## 3. Decisiones técnicas

### 3.1 Proveedor WhatsApp

| Opción | Costo | Pros | Contras |
|---|---|---|---|
| **Meta WhatsApp Cloud API** ✅ *recomendado* | Gratis (inicio: 1.000 conversaciones/mes) | Oficial, sin hostear nada, plantillas de conversación, número verificado | Requiere cuenta Meta Business + verificar número; plantillas con revisión |
| Evolution API (self-hosted) | Gratis (código abierto) | Sin costos, control total | Hay que hostear (VPS), número con WhatsApp Web vinculado (frágil), soporte no oficial |
| Twilio / Vonage | Desde ~$0.005/msg | Muy fácil de integrar, SDKs | De pago, costo por mensaje |

**Recomendación:** **Meta WhatsApp Cloud API** como primario (encaja con la filosofía
del proyecto de usar niveles gratuitos: Render free, Resend free). Dejar el código
aislado tras una interfaz `WhatsAppService` para poder cambiar de proveedor después.

> El envío de un **código OTP** dentro de una conversación iniciada por el usuario
> usa *utility messages* (plantilla aprobada), que Meta factura en el tier gratuito
> inicial. Documentar en la doc de operación la política de plantillas.

### 3.2 Formato del código (OTP)

- **6 dígitos numéricos** (no el enlace de 64 hex actual): más corto de tipear en el
  celular, no requiere abrir el correo.
- **TTL corto: 10 minutos** (vs 1 h del enlace).
- **Un solo uso**, se limpia al verificar.
- **Hasheado en BD** con `bcrypt` (mejora sobre `reset_token`, que hoy se guarda en
  claro): si la BD se filtra, los códigos vigentes no sirven.
- **Máximo 5 intentos** por código; luego se invalida (`reset_attempts`).

### 3.3 Almacenamiento (columnas nuevas en `users`)

```sql
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_code" varchar(72);          -- hash bcrypt
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_code_expires_at" timestamptz;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_attempts" integer NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_channel" varchar(10);       -- 'whatsapp' | 'email'
```

> Idempotente vía `ensure-indexes.service.ts` (patrón ya usado en Fase D1).
> **Ojo:** al ampliar `INDEX_STATEMENTS`, actualizar
> `ensure-indexes.service.spec.ts` (hoy espera 6 sentencias; ya lleva 10 y debe
> contarse dinámicamente).

### 3.4 Flujo propuesto

```
┌─ PASO 1 ─────────────────────────────────────────────────────────┐
│ POST /auth/forgot-password {email}                               │
│   → ¿user.phone existe y está activo?                            │
│      SÍ → genera OTP 6d, hash → users.reset_code (TTL 10 min)    │
│            WhatsAppService.sendResetCode(phone, code)            │
│            reset_channel='whatsapp'                              │
│      NO → comportamiento actual (enlace por correo)              │
│   → respuesta 201 SIEMPRE genérica (no revela si existe/canal)   │
└──────────────────────────────────────────────────────────────────┘
┌─ PASO 2 ─────────────────────────────────────────────────────────┐
│ POST /auth/verify-reset-code {email, code}   → valida OTP        │
│   → 201 con short-lived `reset_session` (JWT 5-10 min)           │
│ POST /auth/reset-password {reset_session, new_password}          │
│   → bcrypt nueva contraseña → limpia código + sesión             │
└──────────────────────────────────────────────────────────────────┘
```

**Razón del `reset_session`:** en el flujo de dos pasos no viaja el token de 64 hex
en la URL; tras verificar el código se emite un JWT corto que autoriza *una sola vez*
a fijar la contraseña. Evita adivinar el OTP y mantiene el endpoint
`reset-password` protegido.

---

## 4. Fases de implementación

### Fase W1 — Backend: OTP + cliente WhatsApp

**Archivos nuevos**
- `services/api-gateway/src/whatsapp/whatsapp.module.ts`
- `services/api-gateway/src/whatsapp/whatsapp.service.ts`
  - Molde idéntico a `EmailService`:
    - `get isConfigured(): boolean` → `WHATSAPP_API_TOKEN` presente.
    - `private async safeSend(...)`: **nunca lanza**, loguea y devuelve `boolean`.
    - `sendResetCode(to: string /*E.164*/, fullName: string, code: string): Promise<boolean>`
      → `fetch POST` a la Meta Cloud API (`https://graph.facebook.com/v20.0/{PHONE_NUMBER_ID}/messages`).
    - Registro en `AuthModule` (providers/exports), inyectado en `AuthService`
      igual que `EmailModule`.

**Archivos modificados**
- `auth.service.ts`
  - `forgotPassword()`: si `user.phone`, crear OTP (`crypto.randomInt(100000, 1000000)`),
    guardar hash, enviar por WhatsApp, `reset_channel='whatsapp'`; si no, flujo actual.
  - Nuevo `verifyResetCode(email, code)`: valida hash + TTL + intentos → emite
    `reset_session` (JWT corto con `purpose:'reset'`).
  - `resetPassword()` acepta `reset_session` además del `token` (mantener ambos
    canales: email-link y WhatsApp-código).
- `auth.controller.ts`
  - `POST /auth/verify-reset-code` con `@Throttle({ttl:60_000, limit:5})`.
  - DTOs nuevos: `VerifyResetCodeDto {email, code (6 dígitos)}`,
    y ampliar `ResetPasswordDto` con `reset_session?`.
- `user.entity.ts`: 4 columnas nuevas (§3.3).
- `ensure-indexes.service.ts`: 4 `ADD COLUMN IF NOT EXISTS`.
- `.env.example` (raíz y del gateway) + `render.yaml` (bloque con `sync: false`):
  ```
  WHATSAPP_PROVIDER=meta                 # meta | evolution | none
  WHATSAPP_PHONE_NUMBER_ID=
  WHATSAPP_API_TOKEN=
  WHATSAPP_TEMPLATE_RESET_CODE=          # plantilla aprobada por Meta
  ```

**Tests:** ampliar `auth.service.spec.ts` (fake de `WhatsAppService` junto al fake
de `EmailService` existente): OTP 6 dígitos, TTL, hash no legible en BD, 5 intentos,
un solo uso, respuesta genérica, fallback a correo sin teléfono.

### Fase W2 — Frontend: flujo en dos pasos

- `ForgotPasswordPage.tsx`: nuevo estado `code` → tras enviar, mostrar **input de
  código de 6 dígitos** (componente nuevo `OtpInput.tsx` tipo auto-focus/pegar),
  contador de reenvío (60 s).
- `authAPI.verifyResetCode(email, code)` en `services/api.ts`.
- `ResetPasswordPage.tsx`: aceptar `?session=` (JWT corto) además de `?token=`;
  si viene de WhatsApp, el flujo es `email → código → nueva contraseña` en las
  mismas páginas (sin salir).
- Mantener el enlace por correo funcionando (usuarios sin teléfono).

### Fase W3 — Endurecimiento y fallback

- **Reenvío de código:** reutilizar `POST /auth/forgot-password` con throttle
  específico (o endpoint `POST /auth/resend-reset-code`, throttle 3/min).
- **Fallback:** si `WhatsAppService.safeSend` devuelve `false`, degradar
  automáticamente al enlace por correo y avisar en el log.
- **Rate limiting por IP y por cuenta** (ya existe throttler por endpoint; añadir
  límite por `email` para evitar bombardeo al número de un usuario).
- **Auditoría:** log estructurado de intentos (`reset_channel`, éxito/fallo) — sin
  números completos en claro en logs (enmascarar `+5842*****214`).
- **Extensión futura (no en este alcance):** usar el mismo OTP para **2FA en el
  login** (`login` → si `TWO_FACTOR_ENABLED`, pedir código WhatsApp antes de
  emitir el JWT). Mismo `WhatsAppService`, nuevo flag en `users`.
- Actualizar `docs/wiki/12-preguntas-frecuentes.md:41` (hoy solo menciona correo).

---

## 5. Seguridad (checklist)

- [ ] OTP hasheado (bcrypt) en BD, nunca en claro.
- [ ] TTL 10 min + un solo uso + máximo 5 intentos con bloqueo temporal.
- [ ] Respuesta de `forgot-password` **idéntica** exista o no la cuenta (sin enum).
- [ ] `reset_session` = JWT corto con `purpose`, firmado con `JWT_SECRET` existente.
- [ ] Throttling por endpoint + por IP.
- [ ] Logs sin teléfono completo.
- [ ] WhatsApp en silencio si no está configurado (`isConfigured`), como el email.
- [ ] Validación E.164 del `phone` guardado antes de enviar.

---

## 6. Riesgos

| Riesgo | Mitigación |
|---|---|
| Meta tarda en aprobar la plantilla del código | Usar utility template desde el día 1; fallback a correo mientras tanto |
| Número de WhatsApp del usuario no coincide con `phone` registrado | Es el mismo campo E.164 del registro; verificar formato al enviar |
| Usuarios sin teléfono (demo/antiguos) | Fallback automático a enlace por correo |
| Costo de conversaciones WhatsApp fuera del free tier | Monitorear; Evolution API como alternativa sin costo |
| Dependencia de red externa (como pasó con SMTP/Gmail) | `safeSend` jamás lanza; flujo sigue funcionando por correo |

---

## 7. Esfuerzo estimado

| Fase | Contenido | Estimación |
|---|---|---|
| W1 | WhatsAppService + OTP + endpoints + DDL + tests backend | 3–4 días |
| W2 | Frontend dos pasos (OtpInput + páginas + API) | 2–3 días |
| W3 | Fallback, rate limits, auditoría, docs | 1–2 días |
| **Total** | | **6–9 días** |

---

## 8. Criterios de aceptación

1. Usuario con teléfono → pide recuperar → recibe código de 6 dígitos por WhatsApp
   en ≤ 30 s.
2. Código correcto → puede fijar contraseña; código incorrecto → error tras 5 intentos.
3. Usuario sin teléfono → recibe el enlace por correo (comportamiento actual intacto).
4. Con `WHATSAPP_API_TOKEN` sin configurar, todo funciona vía correo sin errores.
5. Tests backend en verde (60+ actuales) + nuevo suite de OTP.
