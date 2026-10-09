import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import * as dns from 'dns';
import { dnsCache } from 'nodemailer/lib/shared';

const BRAND_GREEN = '#22c55e';
const BRAND_DARK = '#14532d';

const SEVERITY_COLORS: Record<string, string> = {
  critical: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
};

interface MailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Envío de emails de alertas de campo (ms-advisory). Mismo patrón "fire-and-
 * forget" que api-gateway: `send()` nunca lanza hacia el llamador, solo loguea.
 *
 * Variables: SMTP_HOST/PORT/SECURE, SMTP_USER, SMTP_PASS, EMAIL_FROM, APP_URL.
 * Si faltan credenciales, el envío se omite en silencio (isConfigured=false).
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
    return (
      this.config.get('EMAIL_FROM') || `AgriPlatform <${this.config.get('SMTP_USER') || ''}>`
    );
  }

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
      auth: { user: this.config.get('SMTP_USER'), pass: this.config.get('SMTP_PASS') },
    });
    return this.transporter;
  }

  /**
   * Render tiene IPv6 parcialmente roto hacia el SMTP de Gmail (ENETUNREACH).
   * Nodemailer elige una dirección ALEATORIA entre IPv4 e IPv6, así que el envío
   * era intermitente. Pre-resolvemos el host SOLO a IPv4 y lo inyectamos en el
   * cache DNS de nodemailer para forzar el camino IPv4 de forma confiable.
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
   * Envío vía Resend (API REST por HTTPS). HTTPS sale bien desde la red de
   * Render, a diferencia de SMTP. Requiere RESEND_API_KEY. Devuelve true si la
   * API aceptó el correo (200), false en otro caso (nunca lanza).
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

  private async safeSend(mail: MailOptions): Promise<boolean> {
    if (!this.isConfigured) {
      this.logger.warn(`Correo no configurado. Correo omitido: ${mail.subject}`);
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

  /**
   * Envía una alerta de campo por correo. Agrupa por severidad (críticas y
   * advertencias) para no spamear: el llamador decide qué alertas enviar.
   */
  async sendAlertEmail(opts: {
    to: string;
    fullName: string;
    parcelName: string;
    alerts: { title: string; message: string; severity: string; recommendation?: string | null }[];
  }): Promise<boolean> {
    const worst = opts.alerts.some((a) => a.severity === 'critical')
      ? 'critical'
      : opts.alerts.some((a) => a.severity === 'warning')
        ? 'warning'
        : 'info';
    const color = SEVERITY_COLORS[worst] || BRAND_GREEN;

    const items = opts.alerts
      .map(
        (a) => `
      <tr><td style="padding:14px 0;border-bottom:1px solid #e5e7eb;">
        <span style="display:inline-block;padding:2px 8px;border-radius:9999px;background:${
          SEVERITY_COLORS[a.severity] || '#6b7280'
        };color:#fff;font-size:11px;font-weight:700;text-transform:uppercase;">${
          a.severity === 'critical' ? 'Crítica' : a.severity === 'warning' ? 'Alerta' : 'Aviso'
        }</span>
        <h3 style="margin:8px 0 4px;font-size:15px;color:#111827;">${this.esc(a.title)}</h3>
        <p style="margin:0;color:#374151;font-size:13px;line-height:1.5;">${this.esc(a.message)}</p>
        ${
          a.recommendation
            ? `<p style="margin:6px 0 0;color:#6b7280;font-size:12px;"><strong>Recomendación:</strong> ${this.esc(
                a.recommendation,
              )}</p>`
            : ''
        }
      </td></tr>`,
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f7f5;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7f5;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;max-width:560px;width:100%;">
        <tr><td style="background:${BRAND_DARK};padding:20px 32px;">
          <span style="color:#fff;font-size:20px;font-weight:700;">🌱 AgriPlatform</span>
        </td></tr>
        <tr><td style="padding:32px;">
          <span style="display:inline-block;padding:3px 10px;border-radius:9999px;background:${color};color:#fff;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;">${
            worst === 'critical' ? 'Alerta crítica' : worst === 'warning' ? 'Atención requerida' : 'Aviso'
          }</span>
          <h1 style="margin:12px 0 4px;font-size:21px;color:${BRAND_DARK};">Parcela "${this.esc(
            opts.parcelName,
          )}"</h1>
          <p style="margin:0 0 16px;color:#6b7280;font-size:13px;">Hola ${this.esc(
            opts.fullName,
          )}, detectamos ${opts.alerts.length} condición(es) que requieren tu atención.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items}</table>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0;">
            <tr><td style="border-radius:8px;background:${BRAND_GREEN};">
              <a href="${this.appUrl}/alerts" style="display:inline-block;padding:12px 24px;color:#fff;font-weight:600;text-decoration:none;font-family:Arial,sans-serif;">Ver en AgriPlatform</a>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="background:#f9fafb;padding:16px 32px;font-size:12px;color:#9ca3af;">
          AgriPlatform · Decide con datos, no con intuición<br>${this.appUrl}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

    const text =
      `Alertas para la parcela "${opts.parcelName}":\n\n` +
      opts.alerts.map((a) => `• [${a.severity}] ${a.title}: ${a.message}`).join('\n') +
      `\n\nVer en AgriPlatform: ${this.appUrl}/alerts`;

    return this.safeSend({
      to: opts.to,
      subject: `AgriPlatform · ${opts.alerts.length} alerta(s) en "${opts.parcelName}"`,
      html,
      text,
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
