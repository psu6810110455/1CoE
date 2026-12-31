# Called by test-multipod.ps1 in its disposable docker-desktop namespace.
param([Parameter(Mandatory)][string]$Image)
$parts = (Get-Content "$PSScriptRoot/api.yaml" -Raw).Split('---')
$relaySpec = (Get-Content "$PSScriptRoot/service-test.yaml" -Raw).Split('---')[-1].Replace('coe-local:3126daf',$Image)
Invoke-LocalData create configmap tools "--from-file=$PSScriptRoot/relay.cjs"
($parts[1] + "---" + $parts[2] + "---" + $relaySpec) | kubectl --context=docker-desktop -n $ns apply -f -
if($LASTEXITCODE){throw 'Service, HPA or relay setup failed'}
Invoke-LocalData wait --for=condition=Ready pod/relay --timeout=60s
$port = Start-Process kubectl -ArgumentList '--context=docker-desktop','-n',$ns,'port-forward','pod/relay','--address=127.0.0.1','19496:9080' -WindowStyle Hidden -PassThru
$load = $null
$peak = 0
$dir = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) $ns)
try {
  Start-Sleep 4
  if($port.HasExited){throw 'Relay port forward failed'}
  foreach($phase in 'ramp','repeat','idle'){
    if($phase -eq 'repeat'){
      $deadline = [datetime]::UtcNow.AddSeconds(120)
      do {
        $ep = Invoke-LocalData get endpointslices -l kubernetes.io/service-name=arena -o json | ConvertFrom-Json
        $count = @($ep.items.endpoints | Where-Object { $_.conditions.ready -eq $true }).Count
        if($count -eq 3){break}
        if([datetime]::UtcNow -gt $deadline){throw "Expected 3 ready Service endpoints, found $count"}
        Start-Sleep 2
      } while($true)
      Write-Output "Service endpoints ready=$count"
    }
    if($phase -ne 'idle'){
      $load = Start-Process node -WorkingDirectory "$PSScriptRoot/../.." -ArgumentList 'scripts/load-local.mjs','--local-pod' -RedirectStandardOutput "$dir/$phase.out" -RedirectStandardError "$dir/$phase.err" -PassThru -WindowStyle Hidden
    }
    $end = [datetime]::UtcNow.AddSeconds(240)
    do {
      $state = Invoke-LocalData get deployment/arena,hpa/arena -o json | ConvertFrom-Json
      $ready = [int]$state.items[0].status.readyReplicas
      $desired = $state.items[1].status.desiredReplicas
      $cpu = $state.items[1].status.currentMetrics.resource.current.averageUtilization
      $peak = [math]::Max($peak,$ready)
      Write-Output "$(Get-Date -Format HH:mm:ss) $phase ready=$ready desired=$desired cpuPct=$cpu"
      if($phase -eq 'repeat'){
        kubectl --context=docker-desktop -n $ns top pods -l app=arena --no-headers
      }
      if($phase -eq 'idle'){
        if($ready -eq 1 -and $desired -eq 1){break}
      } elseif($load.HasExited){
        Get-Content "$dir/$phase.out"
        if($load.ExitCode -ne 0){Get-Content "$dir/$phase.err" -Tail 12; throw 'Gameplay load failed'}
        break
      }
      if([datetime]::UtcNow -gt $end){throw "Timeout in $phase"}
      Start-Sleep 5
    } while($true)
  }
  Invoke-LocalData get events --field-selector involvedObject.kind=HorizontalPodAutoscaler -o 'custom-columns=REASON:.reason,MESSAGE:.message'
  if($peak -lt 3){throw "Only $peak ready replicas observed"}
} finally {
  if($load -and !$load.HasExited){$load.Kill()}
  if(!$port.HasExited){$port.Kill()}
  foreach($file in 'ramp.out','ramp.err','repeat.out','repeat.err'){
    $path = Join-Path $dir $file
    if(Test-Path -LiteralPath $path){Remove-Item -LiteralPath $path}
  }
  [IO.Directory]::Delete($dir.FullName)
}
