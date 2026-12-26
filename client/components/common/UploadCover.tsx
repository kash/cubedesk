import LoadingIcon from '@/components/common/LoadingIcon';
import {MAX_IMAGE_BYTES} from '@/shared/request_limits';
import {cn} from '@/util/cn';
import {toastError} from '@/util/toast';
import {CloudArrowUp} from 'phosphor-react';
import React, {useState} from 'react';
import Dropzone from 'react-dropzone';

interface Props {
	upload: (variables: {file: File}) => Promise<{storagePath: string}>;
}

export default function UploadCover(props: Props) {
	const {upload} = props;
	const [loading, setLoading] = useState(false);

	async function onDrop(files: File[]) {
		if (loading) {
			return;
		}

		if (!files.length) {
			toastError('Invalid file. Must be a PNG or JPEG');
			return;
		}

		const file = files[0];
		if (file.size > MAX_IMAGE_BYTES) {
			toastError('Choose an image of 10 MiB or less.');
			return;
		}

		setLoading(true);
		try {
			await upload({file});
		} catch (error) {
			toastError(error instanceof Error ? error.message : 'Could not upload image.');
		} finally {
			setLoading(false);
		}
	}

	let coverIcon = <CloudArrowUp weight="bold" />;

	if (loading) {
		coverIcon = <LoadingIcon />;
	}

	return (
		<div
			className={cn(
				'absolute top-0 left-0 z-[100] flex h-full w-full cursor-pointer items-center justify-center bg-black/80 opacity-0 transition-all duration-100 ease-in-out hover:opacity-100',
				{'opacity-100 transition-none': loading},
			)}
		>
			<Dropzone maxFiles={1} accept={['.png', '.jpeg', '.jpg']} onDrop={onDrop}>
				{({getRootProps, getInputProps}) => (
					<div {...getRootProps()} className="h-full w-full">
						<input {...getInputProps()} />
						<div className="flex h-full w-full items-center justify-center">
							{coverIcon}
						</div>
					</div>
				)}
			</Dropzone>
		</div>
	);
}
