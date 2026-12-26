#!/usr/bin/env bash
# Đưa bản hiện tại lên https://tuancun124-cmyk.github.io/chinh-anh/
#   main     = mã nguồn, gh-pages = bản đã đóng gói.
# Kho công khai nhận bản chụp không kèm lịch sử, để email trong các bản lưu cũ không lộ ra.
set -euo pipefail
cd "$(dirname "$0")/.."

REPO=tuancun124-cmyk/chinh-anh
URL="https://github.com/$REPO.git"
[ -z "$(git status --porcelain)" ] || { echo "Còn thay đổi chưa lưu bản, dừng."; exit 1; }

# Tác giả của bản chụp dùng địa chỉ ẩn danh của GitHub.
export GIT_AUTHOR_NAME=tuancun124-cmyk GIT_COMMITTER_NAME=tuancun124-cmyk
export GIT_AUTHOR_EMAIL=345728532+tuancun124-cmyk@users.noreply.github.com
export GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL

npx tsc -b
MSYS_NO_PATHCONV=1 BASE_PATH=/chinh-anh/ npx vite build --logLevel warn
touch dist/.nojekyll

# Mỗi nhánh nối tiếp bản trước trên kho công khai, nên không bao giờ phải ghi đè.
push_tree() { # nhánh, cây, lời ghi
  local parent=() old
  old=$(git ls-remote "$URL" "refs/heads/$1" | cut -f1)
  if [ -n "$old" ]; then
    git fetch -q --no-tags "$URL" "refs/heads/$1"
    [ "$(git rev-parse "$old^{tree}")" = "$2" ] && { echo "$1: không đổi"; return; }
    parent=(-p "$old")
  fi
  git push -q "$URL" "$(git commit-tree "$2" ${parent[@]+"${parent[@]}"} -m "$3"):refs/heads/$1"
  echo "$1: đã đẩy"
}

IDX=$(mktemp -u)
trap 'rm -f "$IDX"' EXIT
GIT_INDEX_FILE=$IDX git -c core.autocrlf=false --work-tree=dist add -A -f .
SITE_TREE=$(GIT_INDEX_FILE=$IDX git write-tree)

push_tree main "$(git rev-parse 'HEAD^{tree}')" "Chỉnh ảnh $(date +%Y-%m-%d)"
push_tree gh-pages "$SITE_TREE" "Bản đóng gói $(date +%Y-%m-%d)"

# Trả dist về bản chạy ở gốc cho máy này (vite preview cổng 5179).
npx vite build --logLevel warn
