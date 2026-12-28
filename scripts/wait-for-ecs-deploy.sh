#!/usr/bin/env bash
set -euo pipefail

: "${CLUSTER:?}" "${SERVICE:?}" "${TASK_DEFINITION_ARN:?}"
TIMEOUT_SECONDS=${TIMEOUT_SECONDS:-600}

read -r TARGET_GROUP DESIRED < <(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
	--query 'services[0].[loadBalancers[0].targetGroupArn,desiredCount]' --output text)

fail() {
	echo "::error::$1 Check ECS service events and CloudWatch logs for details."
	exit 1
}

deadline=$((SECONDS + TIMEOUT_SECONDS))
last_status=""
while ((SECONDS < deadline)); do
	read -r ROLLOUT FAILED_TASKS < <(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
		--query "services[0].deployments[?taskDefinition=='$TASK_DEFINITION_ARN'] | [0].[rolloutState,failedTasks]" \
		--output text) || true
	if [[ -z ${ROLLOUT:-} ]]; then
		sleep 2
		continue
	fi
	if [[ $ROLLOUT == None ]]; then
		fail "The new deployment is no longer active. ECS may have rolled it back."
	fi
	if [[ $ROLLOUT == FAILED || $FAILED_TASKS -gt 0 ]]; then
		fail "A new task failed to start or became unhealthy."
	fi

	TASKS=$(aws ecs list-tasks --cluster "$CLUSTER" --service-name "$SERVICE" --query taskArns --output text | grep -v '^None$' || true)
	NEW_IPS=""
	if [[ -n $TASKS ]]; then
		read -r -a TASK_ARNS <<< "${TASKS//$'\n'/ }"
		NEW_IPS=$(aws ecs describe-tasks --cluster "$CLUSTER" --tasks "${TASK_ARNS[@]}" \
			--query "tasks[?taskDefinitionArn=='$TASK_DEFINITION_ARN'].attachments[].details[?name=='privateIPv4Address'][].value" \
			--output text | tr '\t' '\n' | grep -v '^$' || true)
	fi

	healthy=0
	status="waiting for new tasks to start"
	if [[ -n $NEW_IPS ]]; then
		TARGETS=$(aws elbv2 describe-target-health --target-group-arn "$TARGET_GROUP" \
			--query 'TargetHealthDescriptions[].[Target.Id,TargetHealth.State]' --output text)
		for ip in $NEW_IPS; do
			state=$(awk -v ip="$ip" '$1 == ip {print $2}' <<<"$TARGETS")
			[[ $state == healthy ]] && healthy=$((healthy + 1))
		done
		status="$healthy/$DESIRED new tasks are healthy"
	fi

	if ((healthy >= DESIRED)); then
		echo "$healthy/$DESIRED new tasks are healthy. Old tasks will drain in the background."
		exit 0
	fi
	if [[ $status != "$last_status" ]]; then
		echo "$(date -u +%H:%M:%S) $status"
		last_status=$status
	fi
	sleep 2
done

fail "Timed out after ${TIMEOUT_SECONDS}s waiting for new tasks to become healthy."
