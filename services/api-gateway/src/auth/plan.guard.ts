import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const PLAN_KEY = 'required_plan';

/**
 * Marca un controlador/método como disponible solo para ciertos planes.
 * Debe usarse DESPUÉS de @UseGuards(JwtAuthGuard, PlanGuard): el guard
 * lee req.user.plan (JwtStrategy ya devolvió la entidad con plan + lazy
 * downgrade de suscripciones vencidas).
 */
export const RequirePlan = (...plans: string[]) => SetMetadata(PLAN_KEY, plans);

@Injectable()
export class PlanGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PLAN_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const user = context.switchToHttp().getRequest()?.user;
    if (!user) {
      // JwtAuthGuard corre primero; sin usuario sería un bug de orden de guards.
      throw new ForbiddenException({
        code: 'PLAN_REQUIRED',
        message: 'Autenticación requerida',
      });
    }

    const plan = user.plan || 'free';
    if (required.includes(plan)) return true;

    throw new ForbiddenException({
      code: 'PLAN_REQUIRED',
      message: 'Esta función está disponible en el Plan Empresas',
      required_plans: required,
      current_plan: plan,
    });
  }
}
