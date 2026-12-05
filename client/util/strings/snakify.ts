export function snakeCase(input: string) {
	return input
		.replace(/([a-z0-9])([A-Z])/g, '$1\0$2')
		.replace(/([A-Z])([A-Z][a-z])/g, '$1\0$2')
		.replace(/[^A-Z0-9]+/gi, '\0')
		.split('\0')
		.filter(Boolean)
		.map((word) => word.toLowerCase())
		.join('_');
}

export function snakifyObject(obj: {[key: string]: any}) {
	if (!obj || typeof obj !== 'object') {
		return {};
	}

	const output: {[key: string]: any} = {};
	const keys = Object.keys(obj);
	for (const key of keys) {
		let val = obj[key];
		if (val && typeof val === 'object') {
			val = snakifyObject(val);
		}
		output[snakeCase(key)] = val;
	}

	return output;
}
