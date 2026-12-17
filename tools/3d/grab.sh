# usage: grab.sh <game-url> <outdir> [name-filter]
G="$1"; O="$2"; F="${3:-.}"; J=$(mktemp); mkdir -p "$O"
curl -sL -c $J -b $J "$G" -o p.html
csrf=$(grep -o 'name="csrf_token" value="[^"]*"' p.html | head -1 | sed 's/.*value="//;s/"//')
url=$(curl -s -c $J -b $J -X POST --data-urlencode "csrf_token=$csrf" "$G/download_url" | python -I -c "import json,sys;print(json.load(sys.stdin)['url'])")
key=${url##*/download/}
curl -sL -c $J -b $J "$url" -o d.html
python -I - d.html > ids.txt <<'PY'
import re,sys
s=open(sys.argv[1],encoding='utf-8').read()
for m in re.finditer(r'data-upload_id="(\d+)".{0,2000}?title="([^"]+)"',s,re.S): print(m.group(1),m.group(2))
PY
cat ids.txt
grep -i -- "$F" ids.txt | while read id name; do
  csrf2=$(grep -o "name=\"csrf_token\" value=\"[^\"]*\"" d.html | head -1 | sed "s/.*value=\"//;s/\"//"); [ -n "$csrf2" ] && csrf=$csrf2; r=$(curl -s -c $J -b $J -X POST -H "X-Requested-With: XMLHttpRequest" -H "Referer: $url" --data-urlencode "csrf_token=$csrf" "$G/file/$id?source=game_download"); echo "$r" | head -c 200; echo; furl=$(echo "$r" | python -I -c "import json,sys;print(json.load(sys.stdin).get('url',''))")
  echo "-> $name"; curl -sL "$furl" -o "$O/$id.zip"
done
ls -la "$O"
