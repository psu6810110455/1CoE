param([switch]$Load,[switch]$ServiceHpa,[string]$Image='coe-local:ccd667a')
$ErrorActionPreference='Stop'
$ns='coe-db-'+[guid]::NewGuid().ToString('N').Substring(0,10)
function Invoke-LocalData {
  kubectl --context=docker-desktop -n $ns @args
  if($LASTEXITCODE){throw 'Local Kubernetes command failed'}
}
Invoke-LocalData create namespace $ns
try {
  $data=@{postgres=[guid]::NewGuid().ToString('N');redis=[guid]::NewGuid().ToString('N')}
  $data.DATABASE_URL="postgresql://postgres:$($data.postgres)@postgres:5432/postgres"
  $data.REDIS_URL="redis://:$($data.redis)@redis:6379"
  @{apiVersion='v1';kind='Secret';metadata=@{name='local-db'};stringData=$data} | ConvertTo-Json -Depth 4 | kubectl --context=docker-desktop -n $ns create -f -
  if($LASTEXITCODE){throw 'Cannot create temporary credentials'}
  Invoke-LocalData apply -f "$PSScriptRoot/data.yaml"
  Invoke-LocalData wait --for=condition=Ready pod/postgres pod/redis --timeout=90s
  $result=Invoke-LocalData exec postgres '--' sh -ec 'export PGPASSWORD="$POSTGRES_PASSWORD"; psql -h postgres -U postgres -At -v ON_ERROR_STOP=1 -c "BEGIN; CREATE TEMP TABLE probe (id int); INSERT INTO probe VALUES (496); SELECT id FROM probe; ROLLBACK;"'
  if($result -notcontains '496'){throw 'Postgres mismatch'}
  $reply=Invoke-LocalData exec redis '--' redis-cli -h redis SET test496 ready EX 30
  if($reply -ne 'OK' -or (Invoke-LocalData exec redis '--' redis-cli -h redis GET test496) -ne 'ready'){throw 'Redis mismatch'}
  Write-Output 'PASS: PostgreSQL transaction and Redis SET/GET through ClusterIP'
  if($Image -notmatch '^coe-local:[a-zA-Z0-9._-]+$'){throw 'Expected local image'}
  $manifest=(Get-Content "$PSScriptRoot/api.yaml" -Raw).Split('---')[0].Replace('coe-local:3126daf',$Image).Replace('value: memory','value: postgres')
  $manifest=$manifest.Replace('          resources:', @"
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef: { name: local-db, key: DATABASE_URL }
            - name: REDIS_URL
              valueFrom:
                secretKeyRef: { name: local-db, key: REDIS_URL }
          resources:
"@)
  $manifest | kubectl --context=docker-desktop -n $ns apply -f -
  if($LASTEXITCODE){throw 'Deployment failed'}
  Invoke-LocalData rollout status deployment/arena --timeout=100s
  if($ServiceHpa){ & "$PSScriptRoot/service-hpa.ps1" -Image $Image; return }
  Invoke-LocalData scale deployment/arena --replicas=3
  Invoke-LocalData rollout status deployment/arena --timeout=100s
  $pods=@(Invoke-LocalData get pods -l app=arena -o name)
  if($pods.Count -ne 3){throw 'Expected 3 pods'}
  $ports=@()
  try {
    for($i=0;$i -lt 3;$i++){
      $ports+=Start-Process kubectl -ArgumentList '--context=docker-desktop','-n',$ns,'port-forward',$pods[$i],'--address=127.0.0.1',"$($i+19501):8080" -WindowStyle Hidden -PassThru
    }
    Start-Sleep 4
    if($ports.HasExited -contains $true){throw 'Port forward failed'}
    if($Load){node "$PSScriptRoot/../../scripts/load-local.mjs" --multi-pod; if($LASTEXITCODE){throw "Load failed"}}
    node "$PSScriptRoot/../../scripts/multipod-local.mjs" $ns $pods[0].Substring(4)
    if($LASTEXITCODE){throw 'Cross-pod test failed'}
    Invoke-LocalData rollout status deployment/arena --timeout=90s
    Invoke-LocalData get pods
  } finally {foreach($proc in $ports){if(!$proc.HasExited){$proc.Kill()}}}
} finally {
  Invoke-LocalData delete namespace $ns --timeout=120s
}
