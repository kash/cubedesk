import {createIntegration, getIntegration, updateIntegration} from '@/server/models/integration';
import {getOrCreateUserProfile, updateUserProfile} from '@/server/models/profile';
import {logger} from '@/server/services/logger';
import {createRedisKey, deleteKeyInRedis, RedisNamespace} from '@/server/services/redis';
import {HttpError, httpGet, httpPostForm} from '@/server/util/http';
import {IntegrationType, LINKED_SERVICES, LinkedServiceData} from '@/shared/integration';
import {Integration} from '@/types/integration';
import {UserAccount} from '@/types/user';
import {TRPCError} from '@trpc/server';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

type OAuthUser = Pick<UserAccount, 'id'>;

export class RevokedIntegrationError extends TRPCError {
	constructor() {
		super({
			code: 'BAD_REQUEST',
			message: 'This account is no longer linked. Please link it again.',
		});
	}
}

function relinkError(type: IntegrationType) {
	return new TRPCError({
		code: 'BAD_REQUEST',
		message: `Please relink your ${LINKED_SERVICES[type].name} account.`,
	});
}

export async function linkOAuthAccount(
	intType: IntegrationType,
	user: OAuthUser,
	code: string,
	redirectUri: string,
) {
	const existing = await getIntegration(user, intType);
	const service = LINKED_SERVICES[intType];
	const tokens = await getOAuthPostRequest(service, service.tokenEndpoint, {
		grant_type: 'authorization_code',
		code,
		redirect_uri: redirectUri,
	});
	const expiresAt = getExpiresAt(tokens);

	// Verify the granted identity before persisting a linked account.
	const identity = await getIdentity(intType, tokens.access_token).catch(() => {
		throw new TRPCError({
			code: 'BAD_GATEWAY',
			message: `Could not read your ${service.name} account. Please try linking again.`,
		});
	});
	try {
		if (intType === 'discord') {
			const profile = await getOrCreateUserProfile(user);
			await updateUserProfile(profile, {discord_id: String(identity.id)});
		}

		if (existing) {
			return await updateIntegration(existing, {
				auth_token: tokens.access_token,
				refresh_token: tokens.refresh_token || '',
				auth_expires_at: expiresAt,
			});
		}
		return await createIntegration(
			user,
			intType,
			tokens.access_token,
			tokens.refresh_token || '',
			expiresAt,
		);
	} catch (error) {
		revokeIfOwnerGone(error, intType, tokens);
		throw error;
	}
}

interface OAuthTokens {
	access_token: string;
	refresh_token?: string;
	expires_in: number;
}

interface OAuthIdentity {
	[key: string]: unknown;
	id?: string | number;
	url?: string | null;
	wca_id?: string | null;
	country_iso2?: string | null;
	created_at?: string | null;
}

async function getOAuthPostRequest(
	service: LinkedServiceData,
	serviceEndpoint: string,
	additionalData: {[key: string]: string} = {},
	timeout = 15000,
) {
	const clientSecret = process.env[`${service.id.toUpperCase()}_SECRET`];
	if (!clientSecret) {
		throw new TRPCError({
			code: 'INTERNAL_SERVER_ERROR',
			message: `${service.name} linking is not configured. Please try again later.`,
		});
	}
	const params = new URLSearchParams({
		client_id: service.clientId,
		client_secret: clientSecret,
		...additionalData,
	});
	try {
		return await httpPostForm<OAuthTokens>(serviceEndpoint, params, {timeout});
	} catch (error) {
		const data = error instanceof HttpError ? (error.data as {error?: string} | null) : null;
		const reason = data?.error;
		if (reason === 'invalid_grant' && additionalData.grant_type === 'refresh_token') {
			throw new RevokedIntegrationError();
		}
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message:
				reason === 'invalid_grant'
					? 'This authorization expired or was already used. Please start linking again.'
					: `Could not connect to ${service.name}. Please try linking again.`,
		});
	}
}

function getExpiresAt(tokens: {access_token?: string; expires_in?: number}) {
	if (
		!tokens?.access_token ||
		!Number.isFinite(tokens.expires_in) ||
		Number(tokens.expires_in) <= 0
	) {
		throw new TRPCError({
			code: 'BAD_GATEWAY',
			message: 'The service returned an invalid authorization response.',
		});
	}
	// OAuth expires_in and stored auth_expires_at are both in seconds.
	return Math.floor(Date.now() / 1000) + Number(tokens.expires_in);
}

async function refreshAuthToken(integration: Integration, type: IntegrationType) {
	if (!integration.refresh_token) {
		throw new RevokedIntegrationError();
	}
	const service = LINKED_SERVICES[type];
	const tokens = await getOAuthPostRequest(service, service.tokenEndpoint, {
		grant_type: 'refresh_token',
		refresh_token: integration.refresh_token,
	});
	try {
		const updated = await updateIntegration(integration, {
			auth_token: tokens.access_token,
			auth_expires_at: getExpiresAt(tokens),
			refresh_token: tokens.refresh_token || integration.refresh_token,
		});
		return updated.auth_token;
	} catch (error) {
		revokeIfOwnerGone(error, type, tokens);
		throw error;
	}
}

async function getIdentity(type: IntegrationType, authToken: string) {
	try {
		const data = await httpGet<(OAuthIdentity & {me?: OAuthIdentity}) | null>(
			LINKED_SERVICES[type].meEndpoint,
			{
				headers: {Authorization: `Bearer ${authToken}`},
				timeout: 15000,
			},
		);
		const identity = data?.me || data;
		if (!identity?.id) {
			throw new TRPCError({
				code: 'BAD_GATEWAY',
				message: 'The service returned an invalid account.',
			});
		}
		return identity;
	} catch (error) {
		if (error instanceof HttpError && error.status === 401) {
			throw new RevokedIntegrationError();
		}
		if (error instanceof TRPCError) throw error;
		throw relinkError(type);
	}
}

export async function getIntegrationGetMe(intType: IntegrationType, user: OAuthUser) {
	const integration = await getIntegration(user, intType);
	if (!integration) {
		return null;
	}
	const expiresAt = Number(integration.auth_expires_at);
	// Legacy rows mixed milliseconds with seconds and must be refreshed once.
	const needsRefresh = expiresAt >= 1e12 || expiresAt <= Math.floor(Date.now() / 1000) + 30;
	if (needsRefresh) {
		const token = await refreshAuthToken(integration, intType);
		return getIdentity(intType, token);
	}

	try {
		return await getIdentity(intType, integration.auth_token);
	} catch (error) {
		if (!(error instanceof RevokedIntegrationError)) throw error;
	}

	// Retry rejected access once with a fresh token.
	const token = await refreshAuthToken(integration, intType);
	return getIdentity(intType, token);
}

export async function revokeIntegration(intType: IntegrationType, user: OAuthUser) {
	const integration = await getIntegration(user, intType);
	if (integration) {
		const service = LINKED_SERVICES[intType];
		// Revocation accepts expired tokens; refreshing first can prevent unlinking a broken account.
		try {
			await getOAuthPostRequest(service, service.revokeEndpoint, {
				token: integration.auth_token,
			});
		} catch {
			// Local unlinking must still work if access was already revoked or the provider is unavailable.
		}
	}
	if (intType === 'discord') {
		const profile = await getOrCreateUserProfile(user);
		await updateUserProfile(profile, {discord_id: null});
	}
}

export function wcaProfileKey(integration: Pick<Integration, 'id' | 'auth_token'>) {
	const version = createHash('sha256').update(integration.auth_token).digest('base64url');
	return createRedisKey(RedisNamespace.WCA_PROFILE, `${integration.id}:${version}`);
}

type DeletedIntegration = Pick<Integration, 'id' | 'service_name' | 'auth_token' | 'refresh_token'>;

export async function revokeDeletedIntegration(grant: DeletedIntegration) {
	const type = grant.service_name;
	if (type !== 'discord' && type !== 'wca') return;
	if (type === 'wca') {
		void deleteKeyInRedis(wcaProfileKey(grant)).catch(() => {
			logger.warn('Could not clear the linked profile cache');
		});
	}
	await revokeTokens(type, grant.auth_token, grant.refresh_token);
}

function revokeIfOwnerGone(error: unknown, type: IntegrationType, tokens: OAuthTokens) {
	if (
		error instanceof Error &&
		'code' in error &&
		(error.code === 'P2025' || error.code === 'P2003')
	) {
		void revokeTokens(type, tokens.access_token, tokens.refresh_token ?? '');
	}
}

async function revokeTokens(type: IntegrationType, access: string, refresh: string) {
	const service = LINKED_SERVICES[type];
	const tokens = new Set([refresh, access]);
	for (const token of tokens) {
		if (!token) continue;
		const waits = [0, 1000, 5000];
		for (const wait of waits) {
			if (wait) await delay(wait);
			try {
				await getOAuthPostRequest(
					service,
					service.revokeEndpoint,
					{
						token,
						token_type_hint: token === refresh ? 'refresh_token' : 'access_token',
					},
					4000,
				);
				break;
			} catch {
				if (wait === waits.at(-1))
					logger.error('Could not revoke a deleted account grant', {provider: type});
			}
		}
	}
}
