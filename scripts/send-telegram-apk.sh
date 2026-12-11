#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"
APK_PATH="${1:-$ROOT_DIR/apps/mobile/android/app/build/outputs/apk/release/app-release.apk}"
MAX_TELEGRAM_BYTES=$((50 * 1024 * 1024))
RCLONE_BIN="${RCLONE_BIN:-/home/dev/.local/bin/rclone}"
GDRIVE_DEST="${GDRIVE_DEST:-gdrive:Force_to_learning/apks}"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

if [[ -z "${TELEGRAM_BOT_TOKEN:-}" ]]; then
  echo "Missing TELEGRAM_BOT_TOKEN in $ENV_FILE" >&2
  exit 1
fi

if [[ ! -f "$APK_PATH" ]]; then
  echo "APK not found: $APK_PATH" >&2
  exit 1
fi

if [[ -z "${TELEGRAM_CHAT_ID:-}" ]]; then
  TELEGRAM_CHAT_ID="$(
    curl -sS "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates" \
      | python3 -c '
import sys, json
data = json.load(sys.stdin)
for item in reversed(data.get("result", [])):
    msg = item.get("message") or item.get("channel_post") or item.get("my_chat_member") or {}
    chat = msg.get("chat") or {}
    if "id" in chat:
        print(chat["id"])
        sys.exit(0)
'
  )"

  if [[ -z "$TELEGRAM_CHAT_ID" ]]; then
    echo "NO_CHAT_ID: No recent messages found in getUpdates for the bot." >&2
    exit 2
  fi

  if grep -q "^TELEGRAM_CHAT_ID=" "$ENV_FILE" 2>/dev/null; then
    sed -i "s/^TELEGRAM_CHAT_ID=.*/TELEGRAM_CHAT_ID=${TELEGRAM_CHAT_ID}/" "$ENV_FILE"
  else
    printf 'TELEGRAM_CHAT_ID=%s\n' "$TELEGRAM_CHAT_ID" >> "$ENV_FILE"
  fi
fi

CAPTION="${2:-Force to Learning - Android Release APK}"
FILE_SIZE_BYTES="$(stat -c%s "$APK_PATH")"
FILE_SIZE_MB="$(python3 -c "print(f'{${FILE_SIZE_BYTES} / (1024 * 1024):.2f}')")"

if (( FILE_SIZE_BYTES > MAX_TELEGRAM_BYTES )); then
  TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
  REMOTE_FILE_NAME="force-to-learning-release-${TIMESTAMP}.apk"
  echo "APK size is ${FILE_SIZE_MB} MB (> 50 MB). Uploading to Google Drive (${GDRIVE_DEST}/${REMOTE_FILE_NAME})..."
  "$RCLONE_BIN" copyto "$APK_PATH" "${GDRIVE_DEST}/${REMOTE_FILE_NAME}"
  GDRIVE_LINK="$("$RCLONE_BIN" link "${GDRIVE_DEST}/${REMOTE_FILE_NAME}" 2>/dev/null || echo "${GDRIVE_DEST}/${REMOTE_FILE_NAME}")"
  echo "Uploaded to Google Drive: ${GDRIVE_LINK}"

  MSG_TEXT="${CAPTION}
📦 الحجم: ${FILE_SIZE_MB} MB (أكبر من 50 ميجا)
☁️ تم الرفع إلى Google Drive:
${GDRIVE_LINK}"

  curl -sS -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    -d "chat_id=${TELEGRAM_CHAT_ID}" \
    --data-urlencode "text=${MSG_TEXT}" > /dev/null
  exit 0
fi

echo "APK size is ${FILE_SIZE_MB} MB (<= 50 MB). Sending directly via Telegram..."
RESPONSE="$(
  curl -sS -F "chat_id=${TELEGRAM_CHAT_ID}" \
    -F "document=@${APK_PATH}" \
    -F "caption=${CAPTION}" \
    "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendDocument"
)"

python3 -c '
import sys, json
res = json.loads(sys.argv[1])
if not res.get("ok"):
    print("Telegram API error:", res, file=sys.stderr)
    sys.exit(1)
chat_id = res["result"]["chat"]["id"]
doc = res["result"].get("document", {})
file_name = doc.get("file_name")
file_size = doc.get("file_size")
print(f"Sent APK to chat {chat_id}: {file_name} ({file_size} bytes)")
' "$RESPONSE"
