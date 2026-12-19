#!/usr/bin/env bash
# End-to-end checks against the deployed stack, with demo timings (about 3 minutes).
#
# Needs the stack deployed with PhotoCheck=off (so reports can be made without a real dog photo):
#   sam deploy --parameter-overrides PhotoCheck=off
#   bash scripts/e2e.sh
#   sam deploy --parameter-overrides PhotoCheck=on      # always turn it back on
#
# Creates two throwaway Cognito test users and deletes them at the end.
set -uo pipefail
STACK=${STACK:-strays-under-cover}
REGION=${REGION:-ap-southeast-2}

out() { aws cloudformation describe-stacks --region "$REGION" --stack-name "$STACK" --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text; }
API=$(out ApiUrl); POOL=$(out UserPoolId); CLIENT=$(out UserPoolClientId)
[ -n "$API" ] && [ "$API" != "None" ] || { echo "Stack $STACK not found"; exit 1; }

WORK=$(mktemp -d)
PASS=0; FAIL=0
check() { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "  ok   $1"; else FAIL=$((FAIL+1)); echo "  FAIL $1 (expected $3, got $2)"; fi; }

USERS=()
TABLE=$(out TableName)
BUCKET=$(aws cloudformation describe-stack-resource --region "$REGION" --stack-name "$STACK" --logical-resource-id PhotoBucket --query StackResourceDetail.PhysicalResourceId --output text)

drop_item() { aws dynamodb delete-item --region "$REGION" --table-name "$TABLE" --key "{\"pk\":{\"S\":\"$1\"},\"sk\":{\"S\":\"$2\"}}" >/dev/null 2>&1; }

# Test data must never stay on the public map: remove the reports, their alerts and photos, and the test profiles.
purge_report() {
  local sk
  for sk in $(aws dynamodb query --region "$REGION" --table-name "$TABLE" --key-condition-expression 'pk = :p' \
    --expression-attribute-values "{\":p\":{\"S\":\"REP#$1\"}}" --query 'Items[].sk.S' --output text); do
    drop_item "REP#$1" "$sk"
  done
  aws s3 rm "s3://$BUCKET/reports/$1.jpg" --region "$REGION" >/dev/null 2>&1
}

cleanup() {
  local id pk
  for id in "${ID:-}" "${ID2:-}"; do [ -n "$id" ] && [ "$id" != null ] && purge_report "$id"; done
  for pk in $(aws dynamodb query --region "$REGION" --table-name "$TABLE" --index-name gsi1 --key-condition-expression 'gsi1pk = :v' \
    --filter-expression 'contains(#n, :t)' --expression-attribute-names '{"#n":"name"}' \
    --expression-attribute-values '{":v":{"S":"VOLUNTEER"},":t":{"S":" Test"}}' --query 'Items[].pk.S' --output text); do
    drop_item "$pk" PROFILE
  done
  for u in "${USERS[@]:-}"; do [ -n "$u" ] && aws cognito-idp admin-delete-user --region "$REGION" --user-pool-id "$POOL" --username "$u" >/dev/null 2>&1; done
  rm -rf "$WORK"
}
trap cleanup EXIT

make_user() { # $1 = label, prints an ID token
  local email="e2e-$1-$(date +%s)-$RANDOM@example.com" pw="Aa1$(openssl rand -hex 12)"
  aws cognito-idp admin-create-user --region "$REGION" --user-pool-id "$POOL" --username "$email" \
    --user-attributes Name=email,Value="$email" Name=email_verified,Value=true --message-action SUPPRESS >/dev/null
  aws cognito-idp admin-set-user-password --region "$REGION" --user-pool-id "$POOL" --username "$email" --password "$pw" --permanent >/dev/null
  echo "$email" >>"$WORK/users"
  aws cognito-idp initiate-auth --region "$REGION" --client-id "$CLIENT" --auth-flow USER_PASSWORD_AUTH \
    --auth-parameters USERNAME="$email",PASSWORD="$pw" --query AuthenticationResult.IdToken --output text
}

# call METHOD PATH [token] [body-file]  -> sets CODE and BODY
call() {
  local args=(-s -o "$WORK/body" -w '%{http_code}' -X "$1" "$API$2" -H 'Content-Type: application/json')
  [ -n "${3:-}" ] && args+=(-H "Authorization: $3")
  [ -n "${4:-}" ] && args+=(--data-binary "@$4")
  CODE=$(curl "${args[@]}"); BODY=$(cat "$WORK/body")
}
j() { echo "$BODY" | jq -r "$1"; }

# A tiny valid JPEG (the photo check is off for this run).
printf '\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9' >"$WORK/p.jpg"
PHOTO=$(base64 <"$WORK/p.jpg" | tr -d '\n')
# A random spot each run, so old test reports are never "duplicates".
LAT=$(awk -v r=$RANDOM 'BEGIN{printf "%.6f", -30 + r/100000}')
LNG=$(awk -v r=$RANDOM 'BEGIN{printf "%.6f", 140 + r/100000}')

report() { # $1 = lat, $2 = lng, $3 = confirmNew
  jq -n --arg p "$PHOTO" --argjson lat "$1" --argjson lng "$2" --argjson c "$3" \
    '{lat:$lat,lng:$lng,landmark:"Behind the test gate",animals:"puppies",count:3,demoMode:true,confirmNew:$c,photo:$p}' >"$WORK/report.json"
  call POST /reports "" "$WORK/report.json"
}

echo "A. Reporting and the ladder"
report "$LAT" "$LNG" true
check "a report needs no account" "$CODE" 201
ID=$(j .report.reportId)
check "puppies are marked urgent" "$(j .report.urgent)" true
check "urgent demo waits are 15 s" "$(j .report.stepSeconds)" 15
check "no landmark in the public view" "$(j '.report.landmark // "none"')" none
check "position is blurred to 3 decimals" "$(j '(.report.lat*1000|round/1000) == .report.lat')" true
sleep 8;  call GET "/reports/$ID"; check "nearby volunteers told at once" "$(j '[.alerts[].level]|join(",")')" near
sleep 17; call GET "/reports/$ID"; check "then those further out" "$(j '[.alerts[].level]|sort|join(",")')" "near,wide"
sleep 16; call GET "/reports/$ID"; check "then the coordinator" "$(j '[.alerts[].level]|sort|join(",")')" "coordinator,near,wide"
check "emails are dry-run until a sender is set" "$(j '.alerts[0].status')" dry-run

echo "B. Duplicates"
report "$LAT" "$LNG" false
check "a second report nearby is questioned" "$CODE" 200
check "it points at the first one" "$(j .duplicate.reportId)" "$ID"
call POST "/reports/$ID/sightings"; check "a sighting is counted" "$(j .sightings)" 2

echo "C. Claim, release, cover"
A=$(make_user a); B=$(make_user b)
while read -r u; do USERS+=("$u"); done <"$WORK/users"
call POST "/reports/$ID/claim"; check "claiming needs sign-in" "$CODE" 401
call POST "/reports/$ID/claim" "$A"; check "claiming needs a profile first" "$CODE" 409
jq -n --argjson lat "$LAT" --argjson lng "$LNG" '{name:"Meera Test",lat:$lat,lng:$lng,radiusKm:3}' >"$WORK/me.json"
call PUT /me "$A" "$WORK/me.json"; check "volunteer A saves an area" "$CODE" 200
jq -n --argjson lat "$LAT" --argjson lng "$LNG" '{name:"Arjun Test",lat:$lat,lng:$lng,radiusKm:3}' >"$WORK/me.json"
call PUT /me "$B" "$WORK/me.json"; check "volunteer B saves an area" "$CODE" 200
call POST "/reports/$ID/claim" "$A"; check "A claims it" "$CODE" 200
check "only the claimer gets the landmark" "$(j .landmark)" "Behind the test gate"
call POST "/reports/$ID/claim" "$B"; check "B cannot also claim it" "$CODE" 409
call POST "/reports/$ID/covered" "$B"; check "B cannot close A's claim" "$CODE" 409
call GET "/reports/$ID"; check "the public sees who, by first name only" "$(j .claimerName)" Meera
sleep 3; check "a claim stops the ladder" "$(j '.alerts|length')" 0
call POST "/reports/$ID/release" "$A"; check "A gives it back" "$(j .status)" open
sleep 6; call GET "/reports/$ID"; check "the ladder starts again" "$(j '.alerts|map(.level)|index("near")!=null')" true
call POST "/reports/$ID/claim" "$B"; check "B claims it" "$CODE" 200
call POST "/reports/$ID/covered" "$B"; check "B marks it covered" "$(j .status)" covered
call GET /reports; check "covered reports leave the map" "$(j "[.reports[]|select(.reportId==\"$ID\")]|length")" 0

echo "D. A claim that is not delivered reopens (90 s)"
report "$LAT" "$LNG" true; ID2=$(j .report.reportId)
call POST "/reports/$ID2/claim" "$A"; check "A claims the second report" "$CODE" 200
CYCLE=$(j .cycle)
sleep 100
call GET "/reports/$ID2"
check "it is open again" "$(j .status)" open
check "on a new cycle" "$([ "$(j .cycle)" -gt "$CYCLE" ] && echo yes || echo no)" yes
check "and nearby volunteers are told again" "$(j '.alerts|map(.level)|index("near")!=null')" true

echo "E. Guard rails"
echo '{"lat":1,"lng":2,"landmark":"x","animals":"dog","count":1}' >"$WORK/bad.json"
call POST /reports "" "$WORK/bad.json"; check "a report needs a photo" "$CODE" 400
call GET /reports/not-an-id; check "unknown ids are a 404" "$CODE" 404
call GET /me; check "/me needs sign-in" "$CODE" 401

echo
echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
