import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PLAN_KEY, PlanGuard, RequirePlan } from './plan.guard';

describe('PlanGuard', () => {
  const makeContext = (user?: { plan?: string }): ExecutionContext =>
    ({
      switchToHttp: () => ({ getRequest: () => (user ? { user } : {}) }),
      getHandler: () => jest.fn(),
      getClass: () => class Stub {},
    } as unknown as ExecutionContext);

  const makeGuard = (required?: string[]) => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(required),
    } as unknown as Reflector;
    return { guard: new PlanGuard(reflector), reflector };
  };

  it('sin metadato RequirePlan deja pasar (endpoint público)', () => {
    const { guard } = makeGuard(undefined);
    expect(guard.canActivate(makeContext(undefined))).toBe(true);
  });

  it('RequirePlan sin planes registrados deja pasar', () => {
    const { guard } = makeGuard([]);
    expect(guard.canActivate(makeContext({ plan: 'free' }))).toBe(true);
  });

  it('business permitido para plan business', () => {
    const { guard } = makeGuard(['business']);
    expect(guard.canActivate(makeContext({ plan: 'business' }))).toBe(true);
  });

  it('rechaza free y pro con PLAN_REQUIRED', () => {
    const { guard } = makeGuard(['business']);
    for (const plan of ['free', 'pro', undefined]) {
      expect(() => guard.canActivate(makeContext({ plan }))).toThrow(ForbiddenException);
    }
    try {
      guard.canActivate(makeContext({ plan: 'free' }));
    } catch (e) {
      expect(e).toMatchObject({
        response: expect.objectContaining({ code: 'PLAN_REQUIRED', current_plan: 'free' }),
      });
    }
  });

  it('sin usuario autenticado también prohíbe (orden de guards)', () => {
    const { guard } = makeGuard(['business']);
    expect(() => guard.canActivate(makeContext(undefined))).toThrow(ForbiddenException);
  });

  it('RequirePlan registra los planes bajo PLAN_KEY (setMetadata)', () => {
    const deco = RequirePlan('business', 'pro');
    expect(typeof deco).toBe('function');
    const target = function Stub() {};
    deco(target);
    expect(Reflect.getMetadata(PLAN_KEY, target)).toEqual(['business', 'pro']);
  });
});
