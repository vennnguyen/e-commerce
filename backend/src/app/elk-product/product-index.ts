import { createHash } from 'crypto';
import { SortBy } from 'src/app/product/dto/search-product.dto';

/**
 * What is stored in Elasticsearch, and the queries on it. The index decides
 * which products match and in what order; everything shown to the visitor is
 * then read from Postgres.
 */
export interface ProductDocument {
  id: string;
  /** In every language. */
  names: string[];
  /** The category and its parents, in every language. */
  categories: string[];
  categoryIds: string[];
  skus: string[];
  /** Other words that name the product: brand, colours, storage sizes. */
  keywords: string[];
  /** Specifications. Searched only when nothing else matches. */
  details: string[];
  /** Original name, for sorting. */
  name: string;
  price: number;
  isActive: boolean;
  ratingAverage: number;
  reviewCount: number;
  viewCount: number;
  createdAt: string;
}

export interface ProductSearchFilters {
  isActive?: boolean;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
}

/** Vietnamese typed with combining marks must equal the precomposed letters. */
export const normalizeText = (text: string) => text.normalize('NFC').trim();

const text = (extra: object = {}) => ({
  type: 'text',
  analyzer: 'words',
  ...extra,
});

/** Joined fields, so the words of one query may be spread over name, category and colour. */
const ALL = ['all', 'everything'];

const DEFINITION = {
  settings: {
    number_of_shards: 1,
    number_of_replicas: 0,
    analysis: {
      filter: {
        // "iphone15" = "iphone 15", "256GB" = "256 gb", "WH-1000XM5" = "wh1000xm5"
        split_numbers: {
          type: 'word_delimiter_graph',
          split_on_case_change: false,
        },
        word_starts: {
          type: 'edge_ngram',
          min_gram: 2,
          max_gram: 15,
          preserve_original: true,
        },
        // Not for numbers: "iphone 12" must not find every "128GB".
        letter_word_starts: {
          type: 'condition',
          filter: ['word_starts'],
          script: {
            source: 'Character.isLetter(token.getTerm().charAt(0))',
          },
        },
      },
      analyzer: {
        // asciifolding drops the Vietnamese marks: "điện thoại" = "dien thoai"
        words: {
          tokenizer: 'whitespace',
          filter: ['lowercase', 'asciifolding', 'split_numbers'],
        },
        starts: {
          tokenizer: 'whitespace',
          filter: [
            'lowercase',
            'asciifolding',
            'split_numbers',
            'letter_word_starts',
          ],
        },
        accents: {
          tokenizer: 'whitespace',
          filter: ['lowercase', 'split_numbers'],
        },
      },
      normalizer: {
        sortable: { type: 'custom', filter: ['lowercase', 'asciifolding'] },
      },
    },
  },
  mappings: {
    dynamic: false,
    properties: {
      id: { type: 'keyword' },
      // Compared on every sync, so only changed products are sent.
      hash: { type: 'keyword', index: false },
      names: text({
        copy_to: ALL,
        fields: {
          accents: { type: 'text', analyzer: 'accents' },
          starts: text({ analyzer: 'starts', search_analyzer: 'words' }),
        },
      }),
      categories: text({ copy_to: ALL }),
      keywords: text({ copy_to: ALL }),
      skus: text({
        copy_to: ALL,
        fields: { exact: { type: 'keyword', normalizer: 'sortable' } },
      }),
      details: text({ copy_to: 'everything' }),
      all: text({
        fields: {
          starts: text({ analyzer: 'starts', search_analyzer: 'words' }),
        },
      }),
      everything: text(),
      categoryIds: { type: 'keyword' },
      name: { type: 'keyword', normalizer: 'sortable' },
      price: { type: 'double' },
      isActive: { type: 'boolean' },
      ratingAverage: { type: 'float' },
      reviewCount: { type: 'integer' },
      viewCount: { type: 'integer' },
      createdAt: { type: 'date' },
    },
  },
};

const sha1 = (value: unknown) =>
  createHash('sha1').update(JSON.stringify(value)).digest('hex');

export const indexDefinition = DEFINITION;

/** Changes with the definition, so a release with a new mapping builds its own index. */
export const indexName = (prefix: string) =>
  `${prefix}-products-${sha1(DEFINITION).slice(0, 10)}`;

/**
 * Tells whether a product must be sent again. Views count only each time they
 * double: they change on every visit and only order the results.
 */
export function documentHash({ viewCount, ...document }: ProductDocument) {
  return sha1([document, Math.floor(Math.log2(viewCount + 1))]);
}

/**
 * Ways to match a query, strictest first. The first one that finds any product
 * is used, so loose matches never mix with good ones.
 */
export const MATCH_LEVELS = ['words', 'details', 'typos'] as const;
export type MatchLevel = (typeof MATCH_LEVELS)[number];

function matchClause(level: MatchLevel, query: string): object {
  switch (level) {
    case 'words':
      return { match: { 'all.starts': { query, operator: 'and' } } };
    case 'details':
      return { match: { everything: { query, operator: 'and' } } };
    case 'typos':
      return {
        match: {
          all: {
            query,
            operator: 'and',
            // One typo from 4 letters, two from 8; the first letter is kept.
            fuzziness: 'AUTO:4,8',
            prefix_length: 1,
          },
        },
      };
  }
}

/** Counts the matches of every level, without the category and price filters. */
export function levelsQuery(query: string, isActive?: boolean): object {
  return {
    size: 0,
    query: isActive === undefined ? { match_all: {} } : { term: { isActive } },
    aggs: {
      levels: {
        filters: {
          filters: Object.fromEntries(
            MATCH_LEVELS.map((level) => [level, matchClause(level, query)]),
          ),
        },
      },
    },
  };
}

const SORTS: Record<SortBy, object[]> = {
  [SortBy.RELEVANCE]: [{ _score: 'desc' }, { viewCount: 'desc' }],
  [SortBy.PRICE_ASC]: [{ price: 'asc' }],
  [SortBy.PRICE_DESC]: [{ price: 'desc' }],
  [SortBy.RATING_DESC]: [{ ratingAverage: 'desc' }, { reviewCount: 'desc' }],
  [SortBy.POPULAR]: [{ viewCount: 'desc' }],
  [SortBy.NAME_ASC]: [{ name: 'asc' }],
  [SortBy.NAME_DESC]: [{ name: 'desc' }],
  [SortBy.CREATED_DESC]: [{ createdAt: 'desc' }],
};

export function productQuery(
  query: string,
  level: MatchLevel,
  { isActive, categoryId, minPrice, maxPrice }: ProductSearchFilters,
  { page, limit, sortBy }: { page: number; limit: number; sortBy: SortBy },
): object {
  const filter: object[] = [matchClause(level, query)];
  if (isActive !== undefined) filter.push({ term: { isActive } });
  if (categoryId) filter.push({ term: { categoryIds: categoryId } });
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.push({ range: { price: { gte: minPrice, lte: maxPrice } } });
  }
  const fuzzy = level === 'typos' ? { fuzziness: 'AUTO:4,8' } : {};
  return {
    from: (page - 1) * limit,
    size: limit,
    track_total_hits: true,
    _source: false,
    query: {
      bool: {
        filter,
        // Ranking only: what matched is already decided above.
        should: [
          { term: { 'skus.exact': { value: query, boost: 50 } } },
          { match_phrase: { names: { query, boost: 4 } } },
          { match: { names: { query, boost: 3, ...fuzzy } } },
          { match: { categories: { query, boost: 3, ...fuzzy } } },
          { match: { 'names.accents': { query, boost: 1 } } },
          { match: { 'names.starts': { query, boost: 1 } } },
          { match: { keywords: { query, boost: 1 } } },
        ],
      },
    },
    sort: [...SORTS[sortBy], { id: 'desc' }],
  };
}
