import { ValidationPipe, VersioningType } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { NextFunction, Request, Response } from 'express';
import { isIP } from 'net';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { APP_CONFIG } from 'src/config/app/app.config';
import { ConfigService } from '@nestjs/config/dist/config.service';
import { verifyInternalSecret } from 'src/shared/utils/internal-secret.util';

export function setupApp(
  app: NestExpressApplication,
  logger: Logger,
  config: ConfigService,
): void {
  //cors
  const appConfig = config.getOrThrow<{ corsOrigin: string[] }>(APP_CONFIG);
  const corsAllowList = appConfig.corsOrigin;
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (corsAllowList.includes(origin)) {
        callback(null, true);
        return;
      }
      // log warning
      logger.warn(`CORS blocked for origin: ${origin}`);
      callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'X-Requested-With',
    ],
    credentials: true,
  });

  // Read the client address from X-Forwarded-For when the request comes from a
  // private address (nginx, the Next.js proxy), for per-visitor rate limits.
  app.set('trust proxy', ['loopback', 'linklocal', 'uniquelocal']);

  // On separate hosts (Vercel + Render) the visitor's address cannot be told
  // from the proxies in between, so the Next.js server sends it along.
  const internalSecret = config.get<string>('INTERNAL_API_SECRET');
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const ip = req.header('x-client-ip');
    if (
      ip &&
      isIP(ip) &&
      verifyInternalSecret(req.header('x-internal-secret'), internalSecret)
    ) {
      Object.defineProperty(req, 'ip', { value: ip });
    }
    next();
  });

  // Validate Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // API versioning
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  app.use(cookieParser());

  app.enableShutdownHooks();
}
