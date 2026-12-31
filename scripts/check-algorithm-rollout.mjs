import {execFileSync} from 'node:child_process';
import process from 'node:process';

const {CLUSTER, SERVICE, CONTAINER} = process.env;

function ecs(command, ...args) {
	return JSON.parse(
		execFileSync('aws', ['ecs', command, ...args, '--output', 'json'], {
			encoding: 'utf8',
			maxBuffer: 16 * 1024 * 1024,
		}),
	);
}

const [service] = ecs('describe-services', '--cluster', CLUSTER, '--services', SERVICE).services;
const {taskDefinition} = ecs(
	'describe-task-definition',
	'--task-definition',
	service.taskDefinition,
);
const container = taskDefinition.containerDefinitions.find(({name}) => name === CONTAINER);
const version = container.environment.find(({name}) => name === 'ALGORITHM_SCHEMA_VERSION')?.value;

if (version === 'renamed') process.exit(0);
if (version !== 'bridge') throw new Error('Deploy the algorithm bridge before renaming tables');
if (
	service.deployments.length !== 1 ||
	service.deployments[0].rolloutState !== 'COMPLETED' ||
	!service.desiredCount ||
	service.runningCount !== service.desiredCount ||
	service.pendingCount
) {
	throw new Error('Wait for the algorithm bridge deployment to complete');
}

for (const status of ['RUNNING', 'STOPPED']) {
	const {taskArns} = ecs(
		'list-tasks',
		'--cluster',
		CLUSTER,
		'--service-name',
		SERVICE,
		'--desired-status',
		status,
	);
	if (status === 'RUNNING' && taskArns.length !== service.desiredCount) {
		throw new Error('Unexpected number of running bridge tasks');
	}
	for (let i = 0; i < taskArns.length; i += 100) {
		const ids = taskArns.slice(i, i + 100);
		const {tasks, failures} = ecs('describe-tasks', '--cluster', CLUSTER, '--tasks', ...ids);
		if (failures.length || tasks.length !== ids.length)
			throw new Error('Cannot verify ECS tasks');
		for (const task of tasks) {
			if (
				task.lastStatus !== status ||
				(status === 'RUNNING' && task.taskDefinitionArn !== service.taskDefinition)
			) {
				throw new Error('Wait for all pre-bridge tasks to stop');
			}
		}
	}
}
