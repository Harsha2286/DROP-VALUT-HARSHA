import {
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getS3Client } from '../config/s3.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { sanitizeFilename } from '../utils/crypto.js';

function assertBucketConfigured(): string {
  if (!env.awsS3Bucket) {
    throw new AppError(503, 'AWS S3 bucket is not configured on the server.', 'S3_NOT_CONFIGURED');
  }
  return env.awsS3Bucket;
}

export async function createPresignedUploadUrl(params: {
  storageKey: string;
  mimeType: string;
  contentLength: number;
}): Promise<{ uploadUrl: string; expiresIn: number }> {
  const bucket = assertBucketConfigured();
  const client = getS3Client();

  // Bucket default encryption (SSE-S3 AES-256) encrypts every uploaded object automatically.
  // Omitting ServerSideEncryption from the presigned PUT avoids browser SignatureDoesNotMatch
  // errors when XHR does not manually send the x-amz-server-side-encryption header.
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: params.storageKey,
    ContentType: params.mimeType,
    ContentLength: params.contentLength,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: env.s3UploadUrlExpiresIn,
  });

  return { uploadUrl, expiresIn: env.s3UploadUrlExpiresIn };
}

export async function verifyUploadedObject(storageKey: string): Promise<{
  contentLength: number;
  contentType: string | undefined;
}> {
  const bucket = assertBucketConfigured();
  const client = getS3Client();

  try {
    const head = await client.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: storageKey,
      })
    );

    return {
      contentLength: Number(head.ContentLength ?? 0),
      contentType: head.ContentType,
    };
  } catch (err: unknown) {
    const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
    if (status === 404 || (err as { name?: string })?.name === 'NotFound') {
      throw new AppError(404, 'Uploaded file object was not found in storage.', 'OBJECT_NOT_FOUND');
    }
    throw new AppError(502, 'Failed to verify uploaded file in cloud storage.', 'S3_VERIFY_FAILED');
  }
}

export async function createPresignedDownloadUrl(params: {
  storageKey: string;
  originalName: string;
  mimeType: string;
  inline?: boolean;
}): Promise<{ downloadUrl: string; expiresIn: number }> {
  const bucket = assertBucketConfigured();
  const client = getS3Client();

  const safeName = sanitizeFilename(params.originalName);
  const dispositionType = params.inline ? 'inline' : 'attachment';

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: params.storageKey,
    ResponseContentType: params.mimeType,
    ResponseContentDisposition: `${dispositionType}; filename="${safeName}"`,
  });

  const downloadUrl = await getSignedUrl(client, command, {
    expiresIn: env.s3DownloadUrlExpiresIn,
  });

  return { downloadUrl, expiresIn: env.s3DownloadUrlExpiresIn };
}

export async function deleteS3Object(storageKey: string): Promise<void> {
  const bucket = assertBucketConfigured();
  const client = getS3Client();

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: storageKey,
    })
  );
}
