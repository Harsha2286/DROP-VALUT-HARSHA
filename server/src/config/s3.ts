import { S3Client } from '@aws-sdk/client-s3';
import { env } from './env.js';

let s3ClientInstance: S3Client | null = null;

/**
 * AWS SDK v3 S3Client using bare-bones modular imports.
 * Uses explicit credentials if provided in env, otherwise falls back to the
 * standard Node credential provider chain (IAM role, shared credentials, etc.).
 */
export function getS3Client(): S3Client {
  if (!s3ClientInstance) {
    const hasExplicitCreds = Boolean(env.awsAccessKeyId && env.awsSecretAccessKey);
    s3ClientInstance = new S3Client({
      region: env.awsRegion,
      ...(hasExplicitCreds
        ? {
            credentials: {
              accessKeyId: env.awsAccessKeyId,
              secretAccessKey: env.awsSecretAccessKey,
            },
          }
        : {}),
    });
  }
  return s3ClientInstance;
}
