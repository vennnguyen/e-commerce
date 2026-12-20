import { Test, TestingModule } from '@nestjs/testing';
import { SessionAuthService } from 'src/app/auth/session-auth.service';
import { UserRole } from 'src/shared/types/enum';
import { LocaleController } from './locale.controller';
import { LocaleService } from './locale.service';
import { TranslationController } from './translation.controller';
import { TranslationService } from './translation.service';

describe('i18n controllers', () => {
  let module: TestingModule;
  const list = jest.fn();
  const resolveAuthenticatedUser = jest.fn();
  const request = { headers: {} } as never;

  beforeEach(async () => {
    jest.resetAllMocks();
    module = await Test.createTestingModule({
      controllers: [LocaleController, TranslationController],
      providers: [
        { provide: LocaleService, useValue: { list } },
        { provide: TranslationService, useValue: {} },
        {
          provide: SessionAuthService,
          useValue: { resolveAuthenticatedUser },
        },
      ],
    }).compile();
  });

  it('should be defined', () => {
    expect(module.get(LocaleController)).toBeDefined();
    expect(module.get(TranslationController)).toBeDefined();
  });

  it('lists active locales without looking up the session', async () => {
    await module.get(LocaleController).list(request);
    expect(list).toHaveBeenCalledWith();
    expect(resolveAuthenticatedUser).not.toHaveBeenCalled();
  });

  it('shows hidden locales to admins only', async () => {
    const controller = module.get(LocaleController);
    await expect(controller.list(request, 'true')).rejects.toMatchObject({
      status: 401,
    });
    resolveAuthenticatedUser.mockResolvedValue({ role: UserRole.CUSTOMER });
    await expect(controller.list(request, 'true')).rejects.toMatchObject({
      status: 403,
    });
    resolveAuthenticatedUser.mockResolvedValue({ role: UserRole.ADMIN });
    await controller.list(request, 'true');
    expect(list).toHaveBeenCalledWith(true);
  });
});
