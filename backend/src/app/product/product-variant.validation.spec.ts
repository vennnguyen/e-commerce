import { BadRequestException } from '@nestjs/common';
import {
  assertOptionsWithVariants,
  OptionInput,
  resolveVariantSelections,
  VariantInput,
} from './product-variant.validation';

const options: OptionInput[] = [
  { name: 'Màu sắc', values: [{ value: 'black' }, { value: 'white' }] },
  { name: 'Dung lượng', values: [{ value: '128gb' }, { value: '256gb' }] },
];

function expectBadRequest(fn: () => unknown, message: RegExp) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).message).toMatch(message);
    return;
  }
  throw new Error('expected BadRequestException');
}

describe('resolveVariantSelections', () => {
  it('returns one value per option, in option order', () => {
    const variants: VariantInput[] = [
      { sku: 'A', optionValues: ['128gb', 'black'] },
      { sku: 'B', optionValues: ['white', '256gb'] },
    ];

    expect(resolveVariantSelections(options, variants)).toEqual([
      [
        { option: 'Màu sắc', value: 'black' },
        { option: 'Dung lượng', value: '128gb' },
      ],
      [
        { option: 'Màu sắc', value: 'white' },
        { option: 'Dung lượng', value: '256gb' },
      ],
    ]);
  });

  it('accepts a product without options or variants', () => {
    expect(resolveVariantSelections([], [])).toEqual([]);
  });

  it('rejects duplicate option names', () => {
    expectBadRequest(
      () =>
        resolveVariantSelections(
          [options[0], { name: 'Màu sắc', values: [{ value: 'red' }] }],
          [],
        ),
      /Option "Màu sắc" bị trùng/,
    );
  });

  it('rejects a value shared by two options', () => {
    expectBadRequest(
      () =>
        resolveVariantSelections(
          [options[0], { name: 'Kiểu', values: [{ value: 'black' }] }],
          [],
        ),
      /Giá trị "black" bị trùng/,
    );
  });

  it('rejects variants without options', () => {
    expectBadRequest(
      () => resolveVariantSelections([], [{ sku: 'A', optionValues: ['x'] }]),
      /phải khai báo options/,
    );
  });

  it('rejects an unknown value', () => {
    expectBadRequest(
      () =>
        resolveVariantSelections(options, [
          { sku: 'A', optionValues: ['red', '128gb'] },
        ]),
      /giá trị "red" không thuộc option nào/,
    );
  });

  it('rejects two values of the same option', () => {
    expectBadRequest(
      () =>
        resolveVariantSelections(options, [
          { sku: 'A', optionValues: ['black', 'white'] },
        ]),
      /chỉ được chọn 1 giá trị cho option "Màu sắc"/,
    );
  });

  it('rejects a variant missing an option', () => {
    expectBadRequest(
      () =>
        resolveVariantSelections(options, [
          { sku: 'A', optionValues: ['black'] },
        ]),
      /thiếu giá trị cho option "Dung lượng"/,
    );
  });

  it('rejects duplicate SKUs', () => {
    expectBadRequest(
      () =>
        resolveVariantSelections(options, [
          { sku: 'A', optionValues: ['black', '128gb'] },
          { sku: 'A', optionValues: ['white', '128gb'] },
        ]),
      /SKU biến thể "A" bị trùng/,
    );
  });

  it('rejects two variants with the same combination', () => {
    expectBadRequest(
      () =>
        resolveVariantSelections(options, [
          { sku: 'A', optionValues: ['black', '128gb'] },
          { sku: 'B', optionValues: ['128gb', 'black'] },
        ]),
      /"B" trùng tổ hợp giá trị với biến thể "A"/,
    );
  });
});

describe('assertOptionsWithVariants', () => {
  it('accepts both or neither', () => {
    expect(() => assertOptionsWithVariants(undefined, undefined)).not.toThrow();
    expect(() => assertOptionsWithVariants([], [])).not.toThrow();
  });

  it('rejects only one of them', () => {
    expectBadRequest(
      () => assertOptionsWithVariants([], undefined),
      /phải được gửi cùng nhau/,
    );
    expectBadRequest(
      () => assertOptionsWithVariants(undefined, []),
      /phải được gửi cùng nhau/,
    );
  });
});
