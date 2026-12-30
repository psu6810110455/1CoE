param([string]$After)
$ErrorActionPreference='Stop'
$baseline=Import-Csv "$PSScriptRoot/results.csv"
$rows=@()
if($After){$comparison=Import-Csv $After}
foreach($b in $baseline){
  $rows+=$b
  if($After){
    $match=@($comparison | Where-Object { $_.runtime -eq $b.runtime -and $_.players -eq $b.players -and $_.turns -eq $b.turns -and $_.attempts -eq $b.attempts })
    if($match.Count -ne 1){throw "Expected one matching run for $($b.runtime) $($b.players) players $($b.turns) turns"}
    $rows+=$match
  }
}
$maxP=($rows | ForEach-Object {[double]$_.p95_ms} | Measure-Object -Maximum).Maximum
$maxT=($rows | ForEach-Object {[double]$_.ack_per_second} | Measure-Object -Maximum).Maximum
$lines=@(
  '# Tech Empire | Local performance'
  ''
  'Each bar is relative to the highest value in its column. Compare only the same setup. Readiness timeouts are reported separately in the README.'
  ''
  '| Run | Runtime | Players × turns | P95 ms ↓ | ACK/s ↑ | Action errors | Finished |'
  '| --- | --- | --- | --- | --- | --- | --- |'
)
$i=0
foreach($r in $rows){
  $label=if($After -and ($i%2)){ 'After' }else{ 'Before' }
  $p='▰'*[int][math]::Round(12*[double]$r.p95_ms/[math]::Max(1,$maxP))
  $t='▰'*[int][math]::Round(12*[double]$r.ack_per_second/[math]::Max(1,$maxT))
  $lines+="| $label | $($r.runtime) | $($r.players) × $($r.turns) | $($r.p95_ms) $p | $($r.ack_per_second) $t | $($r.action_errors)/$($r.attempts) | $($r.finished)/$($r.players) |"
  $i++
}
$lines | Set-Content "$PSScriptRoot/performance.md" -Encoding utf8NoBOM
