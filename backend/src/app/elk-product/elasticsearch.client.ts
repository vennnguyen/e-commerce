import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ELASTICSEARCH_CONFIG,
  ElasticsearchConfig,
} from 'src/config/elasticsearch/elasticsearch.config';

/** A failed call. `status` is missing when the server could not be reached. */
export class ElasticsearchError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly type?: string,
  ) {
    super(message);
    this.name = 'ElasticsearchError';
  }
}

interface ErrorBody {
  error?: { type?: string; reason?: string } | string;
}

/** The few Elasticsearch REST calls product search needs, made with fetch. */
@Injectable()
export class ElasticsearchClient {
  readonly indexPrefix: string;
  private readonly node: string;
  private readonly headers: Record<string, string>;

  constructor(config: ConfigService) {
    const { node, username, password, indexPrefix } =
      config.getOrThrow<ElasticsearchConfig>(ELASTICSEARCH_CONFIG);
    this.node = node;
    this.indexPrefix = indexPrefix;
    this.headers = password
      ? {
          Authorization: `Basic ${Buffer.from(
            `${username}:${password}`,
          ).toString('base64')}`,
        }
      : {};
  }

  get configured(): boolean {
    return Boolean(this.node);
  }

  /** Sends `body` as JSON, or as NDJSON when it is a list of lines (`_bulk`). */
  async request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    body?: object | object[],
    timeoutMs = 30_000,
  ): Promise<T> {
    const ndjson = Array.isArray(body);
    let response: Response;
    let payload: unknown;
    try {
      response = await fetch(`${this.node}${path}`, {
        method,
        headers: {
          ...this.headers,
          'Content-Type': ndjson ? 'application/x-ndjson' : 'application/json',
        },
        body: ndjson
          ? body.map((line) => `${JSON.stringify(line)}\n`).join('')
          : body && JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      payload = await response.json().catch(() => ({}));
    } catch (error) {
      // fetch hides the reason (ECONNREFUSED, ...) in `cause`.
      const { message, cause } = error as Error & { cause?: { code?: string } };
      throw new ElasticsearchError(cause?.code ?? message);
    }
    if (!response.ok) {
      const { error } = payload as ErrorBody;
      const detail = typeof error === 'object' ? error : { reason: error };
      throw new ElasticsearchError(
        detail?.reason ?? `HTTP ${response.status}`,
        response.status,
        (detail as { type?: string })?.type,
      );
    }
    return payload as T;
  }
}
