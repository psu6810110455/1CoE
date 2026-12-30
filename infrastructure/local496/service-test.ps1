param([ValidateSet('start','baseline','compare','stagger','inspect','clean')] [string]$Mode='inspect')
$ErrorActionPreference='Stop'
$ns='coe-service496'
function Invoke-LocalServiceTest {
  kubectl --context=docker-desktop --namespace=$ns @args
  if($LASTEXITCODE){throw "kubectl failed: $args"}
}
if($Mode -eq 'start'){
  Invoke-LocalServiceTest create namespace $ns
  Invoke-LocalServiceTest label namespace $ns owner=coe-service496
  Invoke-LocalServiceTest create configmap tools "--from-file=$PSScriptRoot/probe.cjs" "--from-file=$PSScriptRoot/relay.cjs"
  Invoke-LocalServiceTest apply -f "$PSScriptRoot/service-test.yaml"
  Invoke-LocalServiceTest rollout status deployment/arena --timeout=100s
  return
}
if((Invoke-LocalServiceTest get namespace $ns -o 'jsonpath={.metadata.labels.owner}') -ne 'coe-service496'){throw 'Unexpected namespace'}
if($Mode -eq 'clean'){Invoke-LocalServiceTest delete namespace $ns;return}
if($Mode -eq 'compare'){
  Invoke-LocalServiceTest set resources deployment/arena '--limits=cpu=1,memory=384Mi'
  Invoke-LocalServiceTest rollout status deployment/arena --timeout=100s
}
if($Mode -in 'baseline','compare','stagger'){
  Invoke-LocalServiceTest wait --for=condition=Ready pod/relay --timeout=60s
  $relay=Start-Process -FilePath kubectl -ArgumentList '--context=docker-desktop','-n',$ns,'port-forward','pod/relay','--address=127.0.0.1','19496:9080' -WindowStyle Hidden -PassThru
  try {
    Start-Sleep 3
    if($relay.HasExited){throw 'Port forward failed'}
    $extra = @()
    if($Mode -eq 'stagger'){ $extra += '--stagger' }
    node "$PSScriptRoot/../../scripts/load-local.mjs" --local-pod --service-test @extra
    if($LASTEXITCODE){throw 'Load failed'}
    Start-Sleep 4
  } finally {if(!$relay.HasExited){$relay.Kill()}}
}
Invoke-LocalServiceTest get pods
Invoke-LocalServiceTest logs -l app=arena --prefix --tail=60 | Select-String '"loopMaxMs":[0-9]{3,}'
Invoke-LocalServiceTest get events -o 'custom-columns=TIME:.lastTimestamp,COUNT:.count,POD:.involvedObject.name,MESSAGE:.message' | Select-String 'deadline exceeded|timed out'
