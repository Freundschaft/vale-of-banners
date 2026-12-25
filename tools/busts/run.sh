#!/bin/sh
# builds portraits: sh run.sh <blender> varka pike ...   (needs Blender and Python with Pillow; run it in this folder)
B="$1"; shift
"$B" -b --factory-startup -P build.py -- "$@" | grep -E "Error|line [0-9]|CROSS|triangles"
printf '%s\n' "$@" | xargs -P 8 -I{} python paint.py {}
python pack.py ../../assets/models/busts "$@"
