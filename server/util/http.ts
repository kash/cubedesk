export class HttpError extends Error {
	constructor(
		readonly status: number,
		readonly data: unknown,
	) {
		super(`Request failed with status ${status}`);
		this.name = 'HttpError';
	}
}

interface RequestOptions {
	headers?: Record<string, string>;
	timeout: number;
}

function parseBody(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

async function request<T>(url: string, init: RequestInit, timeout: number): Promise<T> {
	const res = await fetch(url, {...init, signal: AbortSignal.timeout(timeout)});
	const text = await res.text();

	const data = parseBody(text);

	if (!res.ok) {
		throw new HttpError(res.status, data);
	}

	return data as T;
}

export function httpGet<T = unknown>(url: string, {headers, timeout}: RequestOptions) {
	return request<T>(url, {headers}, timeout);
}

export function httpPostForm<T = unknown>(
	url: string,
	body: URLSearchParams,
	{timeout}: RequestOptions,
) {
	return request<T>(url, {method: 'POST', body}, timeout);
}
