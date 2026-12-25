import {reportError} from '@/server/services/errors';
import {logger} from '@/server/services/logger';
import {acquireRedisLock, createRedisKey, RedisNamespace} from '@/server/services/redis';
import {Client, Events, GatewayIntentBits, GuildMember} from 'discord.js';

const GUILD_ID = '799002715299643392';
const MEMBER_ROLE_ID = '820365723334737960';
const INTRODUCTIONS_CHANNEL_ID = '1585834731969318992';

const JOIN_LOCK_TTL_MS = 10 * 60 * 1000;

export async function initDiscordBot() {
	const token = process.env.DISCORD_BOT_TOKEN;
	if (!token) {
		logger.info('DISCORD_BOT_TOKEN is not set, skipping Discord bot');
		return;
	}

	const client = new Client({
		intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
	});

	client.once(Events.ClientReady, () => logger.info('Discord bot connected'));
	client.on(Events.Error, (error) => reportError('Discord bot error', error));
	client.on(Events.GuildMemberAdd, (member) => {
		void handleMemberJoined(member);
	});

	try {
		await client.login(token);
	} catch (error) {
		reportError('Discord bot could not log in', error);
	}
}

async function handleMemberJoined(member: GuildMember) {
	if (member.guild.id !== GUILD_ID || member.user.bot) {
		return;
	}

	const lock = await acquireRedisLock(
		createRedisKey(
			RedisNamespace.DISCORD_MEMBER_JOINED,
			`${member.id}:${member.joinedTimestamp}`,
		),
		JOIN_LOCK_TTL_MS,
	);
	if (!lock) {
		return;
	}

	const results = await Promise.allSettled([
		member.roles.add(MEMBER_ROLE_ID),
		sendWelcomeMessage(member),
	]);
	for (const result of results) {
		if (result.status === 'rejected') {
			reportError('Could not welcome Discord member', result.reason);
		}
	}
}

async function sendWelcomeMessage(member: GuildMember) {
	const channel = await member.client.channels.fetch(INTRODUCTIONS_CHANNEL_ID);
	if (!channel?.isSendable()) {
		throw new Error('Discord introductions channel is not available');
	}

	await channel.send({
		content: `Welcome to CubeDesk, ${member}! You're member #${member.guild.memberCount.toLocaleString('en-US')}. Say hi and tell us your average, main cube and what you're working on.`,
		allowedMentions: {users: [member.id]},
	});
}
