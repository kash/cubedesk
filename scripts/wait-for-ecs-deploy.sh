#!/usr/bin/env bash
set -euo pipefail

: "${CLUSTER:?}" "${SERVICE:?}" "${CONTAINER_NAME:?}" "${TASK_DEFINITION_ARN:?}"
TIMEOUT_SECONDS=${TIMEOUT_SECONDS:-600}

read -r TARGET_GROUP DESIRED < <(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
	--query 'services[0].[loadBalancers[0].targetGroupArn,desiredCount]' --output text)

fail() {
	echo "::error::$1"
	read -r LOG_GROUP LOG_PREFIX < <(aws ecs describe-task-definition --task-definition "$TASK_DEFINITION_ARN" \
		--query "taskDefinition.containerDefinitions[?name=='$CONTAINER_NAME'] | [0].logConfiguration.options.[\"awslogs-group\",\"awslogs-stream-prefix\"]" \
		--output text)
	local stopped
	stopped=$(aws ecs list-tasks --cluster "$CLUSTER" --desired-status STOPPED \
		--max-items 100 --query taskArns --output text | grep -v '^None$' || true)
	[[ -z $stopped ]] && exit 1
	aws ecs describe-tasks --cluster "$CLUSTER" --tasks $stopped \
		--query "tasks[?taskDefinitionArn=='$TASK_DEFINITION_ARN'].[taskArn,stoppedReason,containers[0].reason,containers[0].exitCode]" \
		--output text | while read -r arn reason; do
		echo "Stopped task ${arn##*/}: $reason"
		[[ $LOG_GROUP == None ]] && continue
		echo "::group::Logs of ${arn##*/}"
		aws logs get-log-events --log-group-name "$LOG_GROUP" --log-stream-name "$LOG_PREFIX/$CONTAINER_NAME/${arn##*/}" \
			--limit 50 --query 'events[].message' --output text </dev/null | tr '\t' '\n' || true
		echo "::endgroup::"
	done
	exit 1
}

TARGETS_FILE=$(mktemp)
trap 'rm -f "$TARGETS_FILE"' EXIT

deadline=$((SECONDS + TIMEOUT_SECONDS))
last_status=""
NEW_IPS=""
while ((SECONDS < deadline)); do
	targets_pid=""
	if [[ -n $NEW_IPS ]]; then
		aws elbv2 describe-target-health --target-group-arn "$TARGET_GROUP" \
			--query 'TargetHealthDescriptions[].[Target.Id,TargetHealth.State]' --output text >"$TARGETS_FILE" &
		targets_pid=$!
	fi

	read -r ROLLOUT FAILED_TASKS < <(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
		--query "services[0].deployments[?taskDefinition=='$TASK_DEFINITION_ARN'] | [0].[rolloutState,failedTasks]" \
		--output text) || true
	if [[ -n $targets_pid ]]; then
		wait "$targets_pid" || true
	fi
	if [[ -z ${ROLLOUT:-} ]]; then
		sleep 1
		continue
	fi
	if [[ $ROLLOUT == None ]]; then
		fail "The deployment of $TASK_DEFINITION_ARN is no longer active. ECS may have rolled it back."
	fi
	if [[ $ROLLOUT == FAILED || $FAILED_TASKS -gt 0 ]]; then
		fail "A new task failed to start or became unhealthy. ECS will keep retrying and roll back if it keeps failing."
	fi

	if (($(wc -w <<<"$NEW_IPS") < DESIRED)); then
		TASKS=$(aws ecs list-tasks --cluster "$CLUSTER" --service-name "$SERVICE" --query taskArns --output text | grep -v '^None$' || true)
		if [[ -n $TASKS ]]; then
			NEW_IPS=$(aws ecs describe-tasks --cluster "$CLUSTER" --tasks $TASKS \
				--query "tasks[?taskDefinitionArn=='$TASK_DEFINITION_ARN'].attachments[].details[?name=='privateIPv4Address'][].value" \
				--output text | tr '\t' '\n' | grep -v '^$' || true)
		fi
		if [[ -z $targets_pid && -n $NEW_IPS ]]; then
			continue
		fi
	fi

	healthy=0
	status="waiting for new tasks to start"
	if [[ -n $NEW_IPS ]]; then
		TARGETS=$(<"$TARGETS_FILE")
		status=""
		for ip in $NEW_IPS; do
			state=$(awk -v ip="$ip" '$1 == ip {print $2}' <<<"$TARGETS")
			status+="$ip=${state:-unregistered} "
			[[ $state == healthy ]] && healthy=$((healthy + 1))
		done
	fi

	if [[ $status != "$last_status" ]]; then
		echo "$(date -u +%H:%M:%S) $status"
		last_status=$status
	fi
	if ((healthy >= DESIRED)); then
		echo "$healthy/$DESIRED new tasks are healthy. Old tasks will drain in the background."
		exit 0
	fi
	sleep 1
done

fail "Timed out after ${TIMEOUT_SECONDS}s waiting for new tasks to become healthy."
