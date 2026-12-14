// uuid@14 ships ESM only, which Jest 29 (CommonJS) cannot load.
// Tests map `uuid` here (see "moduleNameMapper" in package.json).
// IDs are random v4 strings; no test should depend on the v7 layout.
import { randomUUID } from 'crypto';

export const v4 = (): string => randomUUID();
export const v7 = (): string => randomUUID();
