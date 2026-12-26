import type {IncomingMessage} from 'node:http';
import ipaddr from 'ipaddr.js';
import {isIP} from 'node:net';

const loadBalancer = ipaddr.IPv4.parseCIDR('10.0.0.0/19');
const cloudflare = [
	'173.245.48.0/20',
	'103.21.244.0/22',
	'103.22.200.0/22',
	'103.31.4.0/22',
	'141.101.64.0/18',
	'108.162.192.0/18',
	'190.93.240.0/20',
	'188.114.96.0/20',
	'197.234.240.0/22',
	'198.41.128.0/17',
	'162.158.0.0/15',
	'104.16.0.0/13',
	'104.24.0.0/14',
	'172.64.0.0/13',
	'131.0.72.0/22',
].map((cidr) => ipaddr.IPv4.parseCIDR(cidr));

export function getClientIp(req: IncomingMessage) {
	const remote = req.socket.remoteAddress;
	if (!remote) return null;
	const peer = ipaddr.process(remote);
	const forwarded = req.headers['x-forwarded-for'];
	if (
		process.env.ENV !== 'production' ||
		typeof forwarded !== 'string' ||
		!(peer instanceof ipaddr.IPv4) ||
		!peer.match(loadBalancer)
	) {
		return peer.toString();
	}

	const chain = forwarded.split(',');
	const upstream = chain.pop()?.trim();
	if (!upstream || !isIP(upstream)) return peer.toString();
	const address = ipaddr.process(upstream);
	if (address instanceof ipaddr.IPv4 && cloudflare.some((range) => address.match(range))) {
		const visitor = chain.pop()?.trim();
		if (visitor && isIP(visitor)) return ipaddr.process(visitor).toString();
	}
	return address.toString();
}

export function ipBucket(ip: string | null) {
	if (!ip) return 'unknown';
	return isIP(ip) === 6 ? ipaddr.IPv6.networkAddressFromCIDR(`${ip}/64`).toString() : ip;
}
