import {logger} from '@/server/services/logger';
import {
	DeleteObjectCommand,
	paginateListObjectsV2,
	PutObjectCommand,
	PutObjectCommandInput,
	S3Client,
} from '@aws-sdk/client-s3';

const BUCKET_NAME = 'cubedesk';

const s3 = process.env.ENV === 'production' ? new S3Client({region: 'us-west-2'}) : undefined;

export async function uploadObject(
	fileBuffer: Buffer,
	path: string,
	options: Partial<PutObjectCommandInput> = {},
) {
	if (!s3) {
		logger.warn(
			'S3 is not available in development environment - Upload Object command is ignored',
		);
		return Promise.resolve();
	}
	const params: PutObjectCommandInput = {
		Bucket: BUCKET_NAME,
		Key: path,
		Body: fileBuffer,
		...options,
	};

	const command = new PutObjectCommand(params);
	return s3.send(command);
}

export async function deleteObject(path: string) {
	if (!s3) {
		logger.warn(
			'S3 is not available in development environment - Delete Object command is ignored',
		);
		return Promise.resolve();
	}
	const params = {
		Bucket: BUCKET_NAME,
		Key: path,
	};

	const command = new DeleteObjectCommand(params);
	return s3.send(command);
}

export async function* listObjects(prefix: string) {
	if (!s3) return;
	for await (const page of paginateListObjectsV2(
		{client: s3},
		{Bucket: BUCKET_NAME, Prefix: prefix},
	)) {
		for (const item of page.Contents ?? []) {
			if (item.Key) yield {key: item.Key, modified: item.LastModified};
		}
	}
}

export async function* listObjectKeys(prefix: string) {
	for await (const {key} of listObjects(prefix)) yield key;
}
