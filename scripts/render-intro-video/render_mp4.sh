#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(pwd)"
mkdir -p "$ROOT_DIR/public/videos" /tmp/pratibha_frames
rm -f /tmp/pratibha_frames/*.jpg

node "$ROOT_DIR/scripts/render-intro-video/render_server.mjs" &
SERVER_PID=$!
cleanup() {
  kill "$SERVER_PID" 2>/dev/null || true
  playwright-cli -s=r0 close 2>/dev/null || true
  playwright-cli -s=r1 close 2>/dev/null || true
}
trap cleanup EXIT
sleep 1

render_worker() {
  local SESSION="$1"
  local START="$2"
  local END="$3"
  local BATCH=26

  playwright-cli -s="$SESSION" open --browser=chromium http://127.0.0.1:4199/ >/dev/null
  playwright-cli -s="$SESSION" resize 1920 1080 >/dev/null
  playwright-cli -s="$SESSION" run-code "async (page) => {
    await page.waitForFunction(() => window.__RENDERER_READY === true, { timeout: 30000 });
  }" >/dev/null

  local cur="$START"
  while [ "$cur" -lt "$END" ]; do
    local rem=$((END - cur))
    local cnt="$BATCH"
    if [ "$rem" -lt "$cnt" ]; then cnt="$rem"; fi
    playwright-cli -s="$SESSION" run-code "async (page) => {
      await page.evaluate(async ([s, c]) => { await window.__renderFrameRange(s, c); }, [$cur, $cnt]);
    }" >/dev/null
    cur=$((cur + cnt))
    echo "[$SESSION] rendered up to frame $cur / $END"
  done

  playwright-cli -s="$SESSION" close >/dev/null
}

echo "Starting 2-worker 1080p 30fps offline render (780 frames)..."
render_worker r0 0 390 &
PID0=$!
render_worker r1 390 780 &
PID1=$!

wait "$PID0"
wait "$PID1"

FRAME_COUNT=$(ls -1 /tmp/pratibha_frames/frame_*.jpg | wc -l)
echo "Total rendered frames: $FRAME_COUNT"
if [ "$FRAME_COUNT" -ne 780 ]; then
  echo "ERROR: Expected 780 frames, got $FRAME_COUNT" >&2
  exit 1
fi

echo "Encoding H.264/AAC MP4 with ffmpeg..."
ffmpeg -y -framerate 30 -i /tmp/pratibha_frames/frame_%04d.jpg \
  -i /tmp/pratibha-intro-audio.wav \
  -c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p \
  -crf 20 -preset medium -r 30 -vsync cfr \
  -c:a aac -b:a 192k -ar 48000 -ac 2 \
  -shortest -movflags +faststart \
  "$ROOT_DIR/public/videos/pratibha-intro.mp4"

# Extract crisp hero poster JPEG (t = 22.8s -> frame 684) for instant lightweight loading
cp /tmp/pratibha_frames/frame_0684.jpg "$ROOT_DIR/public/videos/pratibha-intro-poster.jpg"

echo "Cleaning temporary rendered frames..."
rm -rf /tmp/pratibha_frames /tmp/pratibha_previews

echo "Inspecting finished MP4:"
ls -lh "$ROOT_DIR/public/videos/"
ffprobe -v error -show_entries format=format_name,duration,size,bit_rate \
  -show_entries stream=codec_type,codec_name,profile,width,height,r_frame_rate,pix_fmt,sample_rate,channels \
  "$ROOT_DIR/public/videos/pratibha-intro.mp4"
