#!/bin/sh
# bash check/browser/run.sh all     every page through real clicks, against totals worked out separately from the raw records
# URL0=file:///D:/some/copy.html bash check/browser/run.sh all     tests another file
# four Chrome windows (hidden) on ports 9511 to 9514, each part about a minute or less. Results go to .tmp/browser
cd "$(dirname "$0")"; O=../../.tmp/browser; mkdir -p $O; lane() { n=$1; shift; for p in "$@"; do s=$(date +%s); node b$n.mjs $p > $O/o$n$p.txt 2>&1; echo "time $(( $(date +%s)-s )) s" >> $O/o$n$p.txt; done; }
lane 1 a b c & lane 2 a b c & lane 3 a b & lane 4 a b & wait
for f in o1a o1b o1c o2a o2b o2c o3a o3b o4a o4b; do echo "== $f $(tail -2 $O/$f.txt | tr '\n' ' ')"; grep "FAIL\|TIMEOUT\|Error" $O/$f.txt; done; rmdir prof 2>/dev/null
# second set: the other 12 pages, approvals, import, rescue, reopen, files, phone
if [ "$1" = all ]; then l2() { P=$1; shift; for x in "$@"; do s=$(date +%s); node b${x%?}.mjs ${x#?} $P > $O/o$x.txt 2>&1; echo "time $(( $(date +%s)-s )) s" >> $O/o$x.txt; done; }
l2 9511 5a 6a 7a & l2 9512 5b 6b 7b & l2 9513 5c 6c 7c 8b & l2 9514 6d 7d 8a 8c & wait
for f in 5a 5b 5c 6a 6b 6c 6d 7a 7b 7c 7d 8a 8b 8c; do echo "== o$f $(grep passed $O/o$f.txt) $(tail -1 $O/o$f.txt)"; grep "FAIL\|TIMEOUT\|Error" $O/o$f.txt | cut -c1-330; done; rmdir prof 2>/dev/null; fi
