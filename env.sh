# 렌더 도구가 쓸 FFmpeg 위치 (이 폴더 안에 설치된 것)
R=$(cd "$(dirname "${BASH_SOURCE[0]}")" && (pwd -W 2>/dev/null || pwd))/node_modules
export HYPERFRAMES_FFMPEG_PATH=$R/@ffmpeg-installer/win32-x64/ffmpeg.exe HYPERFRAMES_FFPROBE_PATH=$R/ffprobe-static/bin/win32/x64/ffprobe.exe
hf() { node ~/.claude/skills/hyperframes/scripts/plugin-cli.mjs "$@"; }
