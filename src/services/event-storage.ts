import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";

const s3Client = new S3Client({
    region: "auto",
    endpoint: process.env.R2_PUBLIC_URL
        ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
        : undefined,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
    },
});

const BUCKET_NAME = process.env.R2_BUCKET_NAME || "saltogram";
const MAX_WIDTH = 1200;
const MAX_HEIGHT = 630;
const QUALITY = 82;

export interface EventCoverUploadResult {
    url: string;
    dataUri: string;
    key: string;
}

export const isEventCoverDataUri = (value?: string | null): value is string =>
    typeof value === "string" && value.startsWith("data:image/");

const dataUriToBuffer = (dataUri: string) => {
    const commaIndex = dataUri.indexOf(",");
    if (commaIndex < 0) throw new Error("Data URI de imagen no válida");

    const buffer = Buffer.from(dataUri.slice(commaIndex + 1), "base64");
    if (buffer.length === 0) throw new Error("La imagen está vacía");
    if (buffer.length > 10 * 1024 * 1024) throw new Error("La imagen es demasiado grande (máx. 10MB)");

    return buffer;
};

// Discord solo admite JPG/GIF/PNG en el campo `image` de sus eventos.
const toDiscordJpegDataUri = async (buffer: Buffer) => {
    const jpegBuffer = await sharp(buffer)
        .rotate()
        .resize(MAX_WIDTH, MAX_HEIGHT, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: QUALITY })
        .toBuffer();
    return `data:image/jpeg;base64,${jpegBuffer.toString("base64")}`;
};

/**
 * Comprime una portada (data URI base64) a WebP, la sube a R2 y devuelve
 * tanto la URL pública (para la BD / OpenGraph) como la versión data URI
 * (necesaria para el `image` de los eventos programados de Discord).
 */
export async function uploadEventCover(dataUri: string): Promise<EventCoverUploadResult> {
    const buffer = dataUriToBuffer(dataUri);

    const optimizedBuffer = await sharp(buffer)
        .rotate()
        .resize(MAX_WIDTH, MAX_HEIGHT, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: QUALITY })
        .toBuffer();

    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 15);
    const key = `events/cover-${timestamp}-${randomString}.webp`;

    await s3Client.send(new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: optimizedBuffer,
        ContentType: "image/webp",
    }));

    const url = process.env.R2_PUBLIC_URL
        ? `${process.env.R2_PUBLIC_URL}/${key}`
        : `https://${BUCKET_NAME}.${process.env.R2_ACCOUNT_ID}.r2.dev/${key}`;

    return {
        url,
        key,
        dataUri: await toDiscordJpegDataUri(optimizedBuffer),
    };
}

/**
 * Discord exige data URIs para el cover de sus eventos. Si la portada ya es
 * una URL del CDN, la descarga y la convierte. Devuelve null si no se puede.
 */
export async function resolveEventCoverForDiscord(cover?: string | null): Promise<string | null> {
    if (!cover) return null;

    try {
        if (isEventCoverDataUri(cover)) {
            return await toDiscordJpegDataUri(dataUriToBuffer(cover));
        }

        if (!/^https?:\/\//i.test(cover)) return null;

        const response = await fetch(cover);
        if (!response.ok) return null;

        const buffer = Buffer.from(await response.arrayBuffer());
        return await toDiscordJpegDataUri(buffer);
    } catch (error) {
        console.error("Error al resolver la portada del evento para Discord:", error);
        return null;
    }
}
