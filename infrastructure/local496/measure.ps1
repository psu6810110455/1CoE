$ErrorActionPreference='Stop'
function Invoke-ArenaKubectl {kubectl --context=docker-desktop -n coe-perf496 @args}
function Show-ArenaUsage {
  Get-Date -Format o
  Invoke-ArenaKubectl get hpa arena
  Invoke-ArenaKubectl get deployment arena
  Invoke-ArenaKubectl top pods -l app=arena
}
Show-ArenaUsage
$forward=Start-Process -FilePath kubectl -ArgumentList '--context=docker-desktop','-n','coe-perf496','port-forward','deployment/arena','--address=127.0.0.1','19496:8080' -WindowStyle Hidden -PassThru
try {
 Start-Sleep 3
 if ($forward.HasExited){throw 'Port forward failed'}
 $load=Start-Process -FilePath node -ArgumentList 'scripts/load-local.mjs','--local-pod' -WindowStyle Hidden -PassThru -RedirectStandardOutput 'arena-result.log' -RedirectStandardError 'arena-errors.log'
 while(!$load.WaitForExit(5000)){Show-ArenaUsage}
 Get-Content arena-result.log,arena-errors.log
 if($load.ExitCode -ne 0){throw 'Load test failed'}
} finally {
 if(!$forward.HasExited){$forward.Kill()}
}
for($i=0;$i -lt 20;$i++){
 Show-ArenaUsage
 $replicas=Invoke-ArenaKubectl get deployment arena -o 'jsonpath={.status.readyReplicas}'
 if($i -ge 7 -and $replicas -eq '1'){break}
 Start-Sleep 8
}
Invoke-ArenaKubectl get events -o 'custom-columns=TIME:.lastTimestamp,REASON:.reason,MESSAGE:.message' | Select-String 'SuccessfulRescale|Unhealthy'
