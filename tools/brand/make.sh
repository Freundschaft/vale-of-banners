# makes the preview picture and the icons: bash tools/brand/make.sh <path of chrome.exe>
cd "$(dirname "$0")"; H=$(pwd -W 2>/dev/null || pwd); T=$(mktemp -d); W=$(cd $T; pwd -W 2>/dev/null || pwd)
shot() { "$1" --headless=new --user-data-dir="$W/p" --allow-file-access-from-files --hide-scrollbars --virtual-time-budget=3000 --window-size=$2 --default-background-color=00000000 --screenshot="$W/$3" "$4" 2>/dev/null; }
echo "<style>*{margin:0}img{display:block;width:512px}</style><img src='file:///$H/app.svg'>" > $T/app.html; echo "<style>*{margin:0}img{display:block;width:512px}</style><img src='file:///$H/../../assets/brand/icon.svg'>" > $T/icon.html
shot "$1" 1500,900 card.png "file:///$H/card.html"; shot "$1" 900,900 app.png "file:///$W/app.html"; shot "$1" 900,900 icon.png "file:///$W/icon.html"
python -I - "$W" "$H/../../assets/brand" <<'P'
import sys
from PIL import Image
t,o=sys.argv[1:]; Image.open(t+'/card.png').convert('RGB').crop((0,0,1200,630)).save(o+'/preview.jpg',quality=88,optimize=True)
a=Image.open(t+'/app.png').convert('RGB').crop((0,0,512,512)); i=Image.open(t+'/icon.png').convert('RGBA').crop((0,0,512,512))
for n in (180,192,512): a.resize((n,n),Image.LANCZOS).save(f'{o}/app-{n}.png',optimize=True)
i.resize((48,48),Image.LANCZOS).save(o+'/icon-48.png',optimize=True)
P
