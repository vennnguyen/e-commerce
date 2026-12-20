import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import {
  apiBadRequest,
  apiConflict,
  apiNotFound,
} from 'src/shared/helpers/api-i18n';
import { DataSource, Not, Repository } from 'typeorm';
import {
  CreateLocaleConfigDto,
  CreateLocaleDto,
  LocaleConfigQueryDto,
  UpdateLocaleConfigDto,
  UpdateLocaleDto,
} from './dto/locale.dto';
import { LocaleConfig } from './entities/locale-config.entity';
import { Locale } from './entities/locale.entity';
import {
  CategoryTranslation,
  ProductAttributeTranslation,
  ProductOptionTranslation,
  ProductOptionValueTranslation,
  ProductTranslation,
} from './entities/translation.entity';
import {
  assertMessages,
  DEFAULT_LOCALE,
  normalizeLocaleCode,
} from './i18n.constants';

/** An existing language other than the catalog's own. */
export interface ContentLocale {
  id: string;
  code: string;
}

const LOCALE_MISSING = 'Không tìm thấy ngôn ngữ';
const CONFIG_MISSING = 'Không tìm thấy cấu hình';
const ORDER = { displayOrder: 'ASC', code: 'ASC' } as const;

@Injectable()
export class LocaleService {
  constructor(
    @InjectRepository(Locale)
    private readonly localeRepository: Repository<Locale>,
    @InjectRepository(LocaleConfig)
    private readonly configRepository: Repository<LocaleConfig>,
    private readonly dataSource: DataSource,
    private readonly cache: CacheService,
  ) {}

  // --- languages ---

  /** Active languages for the storefront; admins may ask for all of them. */
  async list(includeInactive = false) {
    const rows = includeInactive
      ? await this.localeRepository.find({ order: ORDER })
      : await this.activeLocales();
    return {
      defaultLocale: DEFAULT_LOCALE,
      locales: rows.map((row) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        nativeName: row.nativeName,
        isDefault: row.isDefault,
        displayOrder: row.displayOrder,
        ...(includeInactive && { isActive: row.isActive }),
      })),
    };
  }

  /**
   * The language to translate a catalog response into, or null for the
   * catalog's own texts. An unknown or hidden code also means those: an old
   * cookie must not break the store.
   */
  async resolve(code: string | undefined): Promise<ContentLocale | null> {
    if (!code) return null;
    const normalized = normalizeLocaleCode(code);
    if (normalized === DEFAULT_LOCALE) return null;
    const locale = (await this.activeLocales()).find(
      (row) => row.code === normalized,
    );
    return locale ? { id: locale.id, code: locale.code } : null;
  }

  /** For translation routes: any language except the catalog's own. */
  async getForContent(code: string): Promise<ContentLocale> {
    const normalized = normalizeLocaleCode(code);
    if (normalized === DEFAULT_LOCALE) {
      apiBadRequest(
        'Nội dung gốc đã viết bằng ngôn ngữ mặc định, hãy sửa trực tiếp sản phẩm hoặc danh mục',
      );
    }
    const locale = await this.localeRepository.findOne({
      where: { code: normalized },
    });
    if (!locale) apiNotFound(LOCALE_MISSING);
    return { id: locale.id, code: locale.code };
  }

  async create(dto: CreateLocaleDto): Promise<Locale> {
    if (dto.isDefault) this.refuseDefaultChange();
    await this.assertCodeFree(dto.code);
    const locale = await this.localeRepository.save(
      this.localeRepository.create(dto),
    );
    await this.cache.invalidate(CATALOG_CACHE);
    return locale;
  }

  async update(id: string, dto: UpdateLocaleDto): Promise<Locale> {
    const locale = await this.getLocale(id);
    if (dto.isDefault !== undefined && dto.isDefault !== locale.isDefault) {
      this.refuseDefaultChange();
    }
    if (locale.isDefault) {
      if (dto.isActive === false) {
        apiBadRequest('Không thể ẩn ngôn ngữ mặc định');
      }
      if (dto.code && dto.code !== locale.code) {
        apiBadRequest('Không thể đổi mã của ngôn ngữ mặc định');
      }
    }
    if (dto.code) await this.assertCodeFree(dto.code, id);
    const saved = await this.localeRepository.save(
      this.localeRepository.merge(locale, dto),
    );
    await this.cache.invalidate(CATALOG_CACHE);
    return saved;
  }

  /** Refused while anything is translated into it: hiding it keeps the work. */
  async remove(id: string): Promise<{ success: true }> {
    const locale = await this.getLocale(id);
    if (locale.isDefault) apiBadRequest('Không thể xóa ngôn ngữ mặc định');
    const used = await Promise.all(
      [
        CategoryTranslation,
        ProductTranslation,
        ProductOptionTranslation,
        ProductOptionValueTranslation,
        ProductAttributeTranslation,
        LocaleConfig,
      ].map((entity) =>
        this.dataSource.manager.exists(entity, { where: { localeId: id } }),
      ),
    );
    if (used.includes(true)) {
      apiConflict(
        'Ngôn ngữ này đang có bản dịch. Hãy ẩn nó thay vì xóa, hoặc xóa hết bản dịch trước',
      );
    }
    await this.localeRepository.delete(id);
    await this.cache.invalidate(CATALOG_CACHE);
    return { success: true };
  }

  // --- UI texts ---

  /** Public: what the frontend lays over its own message files. */
  async messages(query: LocaleConfigQueryDto) {
    const source = query.source ?? 'ecommerce-frontend';
    const requested = normalizeLocaleCode(query.locale ?? DEFAULT_LOCALE);
    const locale = (await this.activeLocales()).find(
      (row) => row.code === requested,
    );
    if (!locale) return { source, locale: requested, configJson: {} };
    const configJson = await this.cache.wrap(
      CATALOG_CACHE,
      `messages:${source}:${locale.code}`,
      async () =>
        (
          await this.configRepository.findOneBy({ source, localeId: locale.id })
        )?.configJson ?? {},
    );
    return { source, locale: locale.code, configJson };
  }

  async listConfigs(query: LocaleConfigQueryDto) {
    const rows = await this.configRepository.find({
      where: {
        ...(query.source && { source: query.source }),
        ...(query.locale && {
          locale: { code: normalizeLocaleCode(query.locale) },
        }),
      },
      relations: { locale: true },
      order: { source: 'ASC', locale: { displayOrder: 'ASC' } },
    });
    return rows.map((row) => this.toConfigView(row));
  }

  async getConfig(id: string) {
    const config = await this.configRepository.findOne({
      where: { id },
      relations: { locale: true },
    });
    if (!config) apiNotFound(CONFIG_MISSING);
    return this.toConfigView(config);
  }

  async createConfig(dto: CreateLocaleConfigDto) {
    assertMessages(dto.configJson);
    await this.getLocale(dto.localeId);
    await this.assertConfigFree(dto.localeId, dto.source);
    const { id } = await this.configRepository.save(
      this.configRepository.create({ ...dto }),
    );
    await this.cache.invalidate(CATALOG_CACHE);
    return this.getConfig(id);
  }

  async updateConfig(id: string, dto: UpdateLocaleConfigDto) {
    const current = await this.getConfig(id);
    if (dto.configJson !== undefined) assertMessages(dto.configJson);
    if (dto.localeId) await this.getLocale(dto.localeId);
    await this.assertConfigFree(
      dto.localeId ?? current.localeId,
      dto.source ?? current.source,
      id,
    );
    await this.configRepository.save({ id, ...dto });
    await this.cache.invalidate(CATALOG_CACHE);
    return this.getConfig(id);
  }

  async removeConfig(id: string): Promise<{ success: true }> {
    const { affected } = await this.configRepository.delete(id);
    if (!affected) apiNotFound(CONFIG_MISSING);
    await this.cache.invalidate(CATALOG_CACHE);
    return { success: true };
  }

  // --- helpers ---

  private activeLocales(): Promise<Locale[]> {
    return this.cache.wrap(CATALOG_CACHE, 'locales', () =>
      this.localeRepository.find({ where: { isActive: true }, order: ORDER }),
    );
  }

  private async getLocale(id: string): Promise<Locale> {
    const locale = await this.localeRepository.findOne({ where: { id } });
    if (!locale) apiNotFound(LOCALE_MISSING);
    return locale;
  }

  private async assertCodeFree(code: string, exceptId?: string) {
    const taken = await this.localeRepository.exists({
      where: exceptId ? { code, id: Not(exceptId) } : { code },
    });
    if (taken) apiConflict('Mã ngôn ngữ đã tồn tại');
  }

  private async assertConfigFree(
    localeId: string,
    source: LocaleConfig['source'],
    exceptId?: string,
  ) {
    const taken = await this.configRepository.exists({
      where: { localeId, source, ...(exceptId && { id: Not(exceptId) }) },
    });
    if (taken) apiConflict('Đã có cấu hình cho ngôn ngữ và source này');
  }

  /** The base columns stay in DEFAULT_LOCALE whatever this table says. */
  private refuseDefaultChange(): never {
    apiBadRequest(
      'Không đổi được ngôn ngữ mặc định: nội dung gốc của cửa hàng viết bằng ngôn ngữ đó',
    );
  }

  private toConfigView({ locale, ...config }: LocaleConfig) {
    return { ...config, locale: locale.code };
  }
}
