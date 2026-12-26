import {MAX_IMAGE_BASE64_LENGTH, MAX_IMAGE_BYTES} from '@/shared/request_limits';
import {TRPCError} from '@trpc/server';
import {imageSize} from 'image-size';
import {Jimp, JimpMime} from 'jimp';
import {z} from 'zod';

const MAX_SIDE = 8192;
const MAX_MEGAPIXELS = 25;
const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
const JPEG_SIGNATURE = Buffer.from('ffd8ff', 'hex');

export const imageUploadInput = z.object({
	fileName: z.string().min(1).max(255),
	data: z.string(),
});

function invalidImage(): never {
	throw new TRPCError({code: 'BAD_REQUEST', message: 'Choose a valid PNG or JPEG image.'});
}

function checkPng(buffer: Buffer) {
	if (
		buffer.length < 33 ||
		buffer.readUInt32BE(8) !== 13 ||
		buffer.toString('ascii', 12, 16) !== 'IHDR'
	) {
		invalidImage();
	}
	if (buffer[28] !== 0) {
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message: 'Save the PNG without interlacing or choose a JPEG.',
		});
	}

	let hasPalette = false;
	let offset = 33;
	while (offset + 12 <= buffer.length) {
		const length = buffer.readUInt32BE(offset);
		const chunk = buffer.toString('ascii', offset + 4, offset + 8);
		if (chunk === 'IHDR' || offset + length + 12 > buffer.length) invalidImage();
		if (chunk === 'PLTE') {
			if (hasPalette || length > 256 * 3) invalidImage();
			hasPalette = true;
		}
		offset += length + 12;
	}
}

export async function prepareImage(data: string, size: number) {
	if (
		data.length > MAX_IMAGE_BASE64_LENGTH ||
		Buffer.byteLength(data, 'base64') > MAX_IMAGE_BYTES
	) {
		throw new TRPCError({
			code: 'PAYLOAD_TOO_LARGE',
			message: 'Choose an image of 10 MiB or less.',
		});
	}

	const buffer = Buffer.from(data, 'base64');
	if (buffer.toString('base64') !== data) invalidImage();

	try {
		if (buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
			checkPng(buffer);
		} else if (!buffer.subarray(0, 3).equals(JPEG_SIGNATURE)) {
			invalidImage();
		}

		const {width, height, type} = imageSize(buffer);
		if (!width || !height || (type !== 'jpg' && type !== 'png')) invalidImage();
		if (width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_MEGAPIXELS * 1_000_000) {
			throw new TRPCError({
				code: 'PAYLOAD_TOO_LARGE',
				message: `Resize the image to at most ${MAX_MEGAPIXELS} megapixels and ${MAX_SIDE} pixels per side.`,
			});
		}

		const image = await Jimp.fromBuffer(buffer, {
			[JimpMime.jpeg]: {maxResolutionInMP: MAX_MEGAPIXELS},
		});
		image.scaleToFit({w: size, h: size});
		const mime = type === 'jpg' ? JimpMime.jpeg : JimpMime.png;
		const resized =
			mime === JimpMime.jpeg
				? await image.getBuffer(mime, {quality: 80})
				: await image.getBuffer(mime);
		return {buffer: resized, extension: type, mime};
	} catch (error) {
		if (error instanceof TRPCError) throw error;
		invalidImage();
	}
}

export type PreparedImage = Awaited<ReturnType<typeof prepareImage>>;
