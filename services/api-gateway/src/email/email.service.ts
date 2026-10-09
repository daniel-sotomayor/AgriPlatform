import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import * as dns from 'dns';
import { dnsCache } from 'nodemailer/lib/shared';

interface MailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const BRAND_GREEN = '#22c55e';
const BRAND_DARK = '#14532d';

/**
 * Servicio de envío de correo con nodemailer (SMTP de Gmail u otro).
 *
 * Diseño pensado para ser "fire-and-forget": `send()` NUNCA lanza excepciones
 * hacia el llamador (solo loguea). Así un fallo de SMTP (credencial inválida,
 * red caída) no rompe el registro de usuarios ni el flujo de login.
 *
 * Variables de entorno:
 *   SMTP_HOST (default smtp.gmail.com), SMTP_PORT (465), SMTP_SECURE (true si 465)
 *   SMTP_USER, SMTP_PASS  → credenciales (en Gmail: contraseña de aplicación)
 *   EMAIL_FROM            (default: "AgriPlatform <SMTP_USER>")
 *   APP_URL               (default http://localhost:5173) → enlaces de verificación/reset
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private config: ConfigService) {}

  private get appUrl(): string {
    return (this.config.get('APP_URL') || 'http://localhost:5173').replace(/\/$/, '');
  }

  private get from(): string {
    return this.config.get('EMAIL_FROM') || `AgriPlatform <${this.config.get('SMTP_USER') || ''}>`;
  }

  /** true si hay un proveedor de correo configurado (Resend o SMTP). */
  get isConfigured(): boolean {
    return Boolean(
      this.config.get('RESEND_API_KEY') ||
        (this.config.get('SMTP_USER') && this.config.get('SMTP_PASS')),
    );
  }

  private getTransporter(): nodemailer.Transporter {
    if (this.transporter) return this.transporter;

    const host = this.config.get('SMTP_HOST', 'smtp.gmail.com');
    const port = Number(this.config.get('SMTP_PORT', '465'));
    const secure = this.config.get('SMTP_SECURE') ?? String(port) === '465';

    this.primeIpv4Cache(host);

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: secure === true || secure === 'true',
      auth: {
        user: this.config.get('SMTP_USER'),
        pass: this.config.get('SMTP_PASS'),
      },
    });
    return this.transporter;
  }

  /**
   * Render tiene IPv6 parcialmente roto hacia el SMTP de Gmail (ENETUNREACH en
   * 2607:f8b0:...). Nodemailer elige una dirección ALEATORIA entre IPv4 e IPv6
   * (formatDNSValue usa Math.random), así que cuando tocaba IPv6 el envío
   * fallaba con timeout de forma intermitente. Para forzar IPv4 de forma
   * confiable, pre-resolvemos el host SOLO a IPv4 y lo inyectamos en el cache
   * DNS de nodemailer (dnsCache), de modo que resolveHostname devuelva únicamente
   * direcciones IPv4. Se hace de forma asíncrona y no bloquea el arranque.
   */
  private primeIpv4Cache(host: string): void {
    try {
      dns.resolve4(host, (err, addresses) => {
        if (err || !addresses?.length) {
          this.logger.warn(
            `No se pudo resolver IPv4 de ${host} (${err?.message ?? 'sin direcciones'}); ` +
              'se usará la resolución por defecto de nodemailer.',
          );
          return;
        }
        dnsCache.set(host, {
          value: { addresses },
          expires: Date.now() + 60 * 60 * 1000,
        });
        this.logger.log(`DNS cache IPv4 poblado para ${host}: ${addresses.join(', ')}`);
      });
    } catch (error) {
      this.logger.warn(
        `No se pudo poblar el cache IPv4 de ${host}: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Envío vía Resend (API REST por HTTPS). A diferencia de SMTP, HTTPS sale bien
   * desde la red de Render. Requiere RESEND_API_KEY. Devuelve true si la API
   * aceptó el correo (200), false en otro caso (nunca lanza).
   */
  private async sendViaResend(apiKey: string, mail: MailOptions): Promise<boolean> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [mail.to],
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Resend API ${res.status}: ${body.slice(0, 200)}`);
    }
    return true;
  }

  /** Envío seguro: loguea errores pero no propaga excepciones. */
  private async safeSend(mail: MailOptions): Promise<boolean> {
    if (!this.isConfigured) {
      this.logger.warn(
        'Correo no configurado (falta RESEND_API_KEY o SMTP_USER/SMTP_PASS). ' +
          'Correo omitido: ' + mail.subject,
      );
      return false;
    }
    try {
      // Resend (API por HTTPS) es el primario en producción: la red de Render no
      // alcanza el SMTP de Gmail de forma confiable (timeouts). SMTP queda como
      // fallback para desarrollo local.
      const resendKey = this.config.get('RESEND_API_KEY');
      const ok = resendKey
        ? await this.sendViaResend(resendKey, mail)
        : Boolean(await this.getTransporter().sendMail({ from: this.from, ...mail }));
      if (ok) {
        this.logger.log(`Correo enviado a ${mail.to}: ${mail.subject}`);
      }
      return ok;
    } catch (err) {
      this.logger.error(
        `Fallo al enviar correo a ${mail.to}: ${(err as Error).message}`,
        (err as Error).stack,
      );
      return false;
    }
  }

  // ── Plantillas ────────────────────────────────────────────────────────────

  private layout(title: string, bodyHtml: string, ctaLabel?: string, ctaUrl?: string): string {
    const cta =
      ctaLabel && ctaUrl
        ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;"><tr><td style="border-radius:8px;background:${BRAND_GREEN};"><a href="${ctaUrl}" style="display:inline-block;padding:12px 24px;color:#ffffff;font-weight:600;text-decoration:none;font-family:Arial,sans-serif;">${ctaLabel}</a></td></tr></table>`
        : '';

    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#f4f7f5;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7f5;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;max-width:560px;width:100%;">
        <tr><td style="background:${BRAND_DARK};padding:20px 32px;">
          <span style="color:#ffffff;font-size:20px;font-weight:700;">🌱 AgriPlatform</span>
        </td></tr>
        <tr><td style="padding:32px;">
          <h1 style="margin:0 0 16px;font-size:22px;color:${BRAND_DARK};">${title}</h1>
          ${bodyHtml}
          ${cta}
          <p style="margin:24px 0 0;font-size:13px;color:#6b7280;">Si no solicitaste este correo, puedes ignorarlo con seguridad.</p>
        </td></tr>
        <tr><td style="background:#f9fafb;padding:16px 32px;font-size:12px;color:#9ca3af;">
          AgriPlatform · Decide con datos, no con intuición<br>${this.appUrl}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  }

  async sendVerificationEmail(to: string, fullName: string, token: string): Promise<boolean> {
    const url = `${this.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const html = this.layout(
      'Verifica tu correo',
      `<p>Hola <strong>${this.esc(fullName)}</strong>,</p>
       <p>Gracias por registrarte en AgriPlatform. Confirma que este correo es tuyo para activar tu cuenta y recibir alertas de campo.</p>
       <p style="font-size:13px;color:#6b7280;">Este enlace caduca en 24 horas.</p>`,
      'Verificar mi correo',
      url,
    );
    return this.safeSend({
      to,
      subject: 'Confirma tu correo en AgriPlatform',
      html,
      text: `Hola ${fullName}, verifica tu correo en AgriPlatform: ${url} (caduca en 24 h).`,
    });
  }

  async sendPasswordResetEmail(to: string, fullName: string, token: string): Promise<boolean> {
    const url = `${this.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const html = this.layout(
      'Restablece tu contraseña',
      `<p>Hola <strong>${this.esc(fullName)}</strong>,</p>
       <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta de AgriPlatform.</p>
       <p style="font-size:13px;color:#6b7280;">Este enlace caduca en 1 hora. Si no fuiste tú, ignora este correo: tu contraseña no cambia.</p>`,
      'Elegir nueva contraseña',
      url,
    );
    return this.safeSend({
      to,
      subject: 'Restablece tu contraseña de AgriPlatform',
      html,
      text: `Hola ${fullName}, restablece tu contraseña en AgriPlatform: ${url} (caduca en 1 h).`,
    });
  }

  async sendWelcomeEmail(to: string, fullName: string): Promise<boolean> {
    const html = this.layout(
      '¡Bienvenido a AgriPlatform!',
      `<p>Hola <strong>${this.esc(fullName)}</strong>,</p>
       <p>Tu correo está verificado y tu cuenta está lista. Ya puedes:</p>
       <ul style="padding-left:18px;color:#374151;line-height:1.7;">
         <li>Registrar tus parcelas sobre mapas satelitales.</li>
         <li>Recibir alertas de helada, calor, lluvia y viento.</li>
         <li>Planificar el riego con la evapotranspiración FAO-56.</li>
       </ul>
       <p>Entra y saca el primer diagnóstico de tus cultivos.</p>`,
      'Ir a mi panel',
      `${this.appUrl}/dashboard`,
    );
    return this.safeSend({
      to,
      subject: '¡Bienvenido a AgriPlatform! Tu cuenta está lista',
      html,
      text: `Hola ${fullName}, tu correo está verificado. Entra a AgriPlatform: ${this.appUrl}/dashboard`,
    });
  }

  private esc(s: string): string {
    return (s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
