import { registerAs } from '@nestjs/config';

export const ELASTICSEARCH_CONFIG = 'elasticsearch';

export interface ElasticsearchConfig {
  /** For example http://localhost:9200. Empty = not configured. */
  node: string;
  username: string;
  password: string;
  /** Starts every index name. Holds the database name, so backends on different databases can share one server. */
  indexPrefix: string;
}

export default registerAs(
  ELASTICSEARCH_CONFIG,
  (): ElasticsearchConfig => ({
    node: (process.env.ELASTICSEARCH_NODE?.trim() ?? '').replace(/\/+$/, ''),
    username: process.env.ELASTICSEARCH_USERNAME?.trim() || 'elastic',
    password: process.env.ELASTICSEARCH_PASSWORD ?? '',
    // Index names allow lower case only.
    indexPrefix: (process.env.DB_NAME ?? 'ecommerce').toLowerCase(),
  }),
);
