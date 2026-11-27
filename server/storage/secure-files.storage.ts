import { existsSync, mkdirSync, promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { HttpError } from "../errors/http-error.js";

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;
const LOCAL_UPLOAD_ROOT = path.resolve(process.cwd(), "secure_uploads");
const AWS_REGION = process.env.AWS_REGION;
const AWS_BUCKET_NAME = process.env.AWS_BUCKET_NAME;
const HAS_EXPLICIT_AWS_CREDS = !!process.env.AWS_ACCESS_KEY_ID && !!process.env.AWS_SECRET_ACCESS_KEY;
const STORAGE_DRIVER =
  process.env.STORAGE_DRIVER ??
  (process.env.NODE_ENV === "production" ? "s3" : HAS_EXPLICIT_AWS_CREDS ? "s3" : "local");

function sanitizeFileName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function assertAllowedMimeType(mimeType: string) {
  const allowed = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/plain",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]);

  if (!allowed.has(mimeType)) {
    throw new HttpError(400, "Tipo de archivo no permitido");
  }
}

function assertFileSize(size: number) {
  if (size <= 0 || size > MAX_FILE_SIZE_BYTES) {
    throw new HttpError(400, "Tamano de archivo invalido");
  }
}

function ensureLocalUploadRoot() {
  if (!existsSync(LOCAL_UPLOAD_ROOT)) {
    mkdirSync(LOCAL_UPLOAD_ROOT, { recursive: true });
  }
}

function buildLocalPath(storageKey: string) {
  return path.resolve(LOCAL_UPLOAD_ROOT, storageKey);
}

function getS3Client() {
  if (!AWS_REGION || !AWS_BUCKET_NAME) {
    throw new HttpError(500, "Configuracion de storage S3 incompleta");
  }

  return new S3Client({
    region: AWS_REGION,
    ...(HAS_EXPLICIT_AWS_CREDS
      ? {
          credentials: {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
          },
        }
      : {}),
  });
}

/** Writes bytes to local disk or S3 (encrypted at rest), depending on the configured driver. */
async function writeStoredFile(storageKey: string, buffer: Buffer, mimeType: string) {
  if (STORAGE_DRIVER === "local") {
    ensureLocalUploadRoot();
    const targetPath = buildLocalPath(storageKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);
    return;
  }
  await getS3Client().send(new PutObjectCommand({ Bucket: AWS_BUCKET_NAME!, Key: storageKey, Body: buffer, ContentType: mimeType, ServerSideEncryption: "AES256" }));
}

export interface StoredSecureFile {
  storageKey: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
}

export const secureFilesStorage = {
  driver: STORAGE_DRIVER,

  /** Proof-of-delivery photo for a delivery stop; same storage and checks as service files. */
  async uploadDeliveryEvidence(input: { buffer: Buffer; stopId: string; originalFileName: string; mimeType: string; fileSizeBytes: number }): Promise<StoredSecureFile> {
    assertAllowedMimeType(input.mimeType);
    assertFileSize(input.fileSizeBytes);
    const storageKey = path
      .join("deliveries", input.stopId, "evidences", `${Date.now()}-${randomUUID()}-${sanitizeFileName(input.originalFileName)}`)
      .replace(/\\/g, "/");
    await writeStoredFile(storageKey, input.buffer, input.mimeType);
    return { storageKey, originalFileName: input.originalFileName, mimeType: input.mimeType, fileSizeBytes: input.fileSizeBytes };
  },

  async uploadServiceFile(input: {
    buffer: Buffer;
    serviceId: string;
    category: "evidences" | "attachments";
    originalFileName: string;
    mimeType: string;
    fileSizeBytes: number;
  }): Promise<StoredSecureFile> {
    assertAllowedMimeType(input.mimeType);
    assertFileSize(input.fileSizeBytes);

    const safeFileName = sanitizeFileName(input.originalFileName);
    const storageKey = path
      .join("services", input.serviceId, input.category, `${Date.now()}-${randomUUID()}-${safeFileName}`)
      .replace(/\\/g, "/");

    if (STORAGE_DRIVER === "local") {
      ensureLocalUploadRoot();
      const targetPath = buildLocalPath(storageKey);
      await fs.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.writeFile(targetPath, input.buffer);
      return {
        storageKey,
        originalFileName: input.originalFileName,
        mimeType: input.mimeType,
        fileSizeBytes: input.fileSizeBytes,
      };
    }

    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: AWS_BUCKET_NAME!,
        Key: storageKey,
        Body: input.buffer,
        ContentType: input.mimeType,
        ServerSideEncryption: "AES256",
      }),
    );

    return {
      storageKey,
      originalFileName: input.originalFileName,
      mimeType: input.mimeType,
      fileSizeBytes: input.fileSizeBytes,
    };
  },

  async getDownloadUrl(storageKey: string, downloadFileName: string) {
    if (STORAGE_DRIVER === "local") {
      return null;
    }

    const client = getS3Client();
    return getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: AWS_BUCKET_NAME!,
        Key: storageKey,
        ResponseContentDisposition: `attachment; filename="${encodeURIComponent(downloadFileName)}"`,
      }),
      { expiresIn: 300 },
    );
  },

  async getInlineUrl(storageKey: string, fileName: string) {
    if (STORAGE_DRIVER === "local") return null;

    const client = getS3Client();
    return getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: AWS_BUCKET_NAME!,
        Key: storageKey,
        ResponseContentDisposition: `inline; filename="${encodeURIComponent(fileName)}"`,
      }),
      { expiresIn: 300 },
    );
  },

  async readLocalFile(storageKey: string) {
    if (STORAGE_DRIVER !== "local") return null;
    const filePath = buildLocalPath(storageKey);
    if (!existsSync(filePath)) return null;
    return fs.readFile(filePath);
  },

  async hasLocalFile(storageKey: string) {
    if (STORAGE_DRIVER !== "local") {
      return false;
    }

    return existsSync(buildLocalPath(storageKey));
  },
};
