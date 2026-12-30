$ErrorActionPreference='Stop'
$ns='coe-db-'+[guid]::NewGuid().ToString('N').Substring(0,10)
function Invoke-LocalData {
  kubectl --context=docker-desktop -n $ns @args
  if($LASTEXITCODE){throw 'Local Kubernetes command failed'}
}
Invoke-LocalData create namespace $ns
try {
  $data=@{postgres=[guid]::NewGuid().ToString('N');redis=[guid]::NewGuid().ToString('N')}
  @{apiVersion='v1';kind='Secret';metadata=@{name='local-db'};stringData=$data} | ConvertTo-Json -Depth 4 | kubectl --context=docker-desktop -n $ns create -f -
  if($LASTEXITCODE){throw 'Cannot create temporary credentials'}
  Invoke-LocalData apply -f "$PSScriptRoot/data.yaml"
  Invoke-LocalData wait --for=condition=Ready pod/postgres pod/redis --timeout=90s
  $result=Invoke-LocalData exec postgres '--' sh -ec 'export PGPASSWORD="$POSTGRES_PASSWORD"; psql -h postgres -U postgres -At -v ON_ERROR_STOP=1 -c "BEGIN; CREATE TEMP TABLE probe (id int); INSERT INTO probe VALUES (496); SELECT id FROM probe; ROLLBACK;"'
  if($result -notcontains '496'){throw 'Postgres mismatch'}
  $reply=Invoke-LocalData exec redis '--' redis-cli -h redis SET test496 ready EX 30
  if($reply -ne 'OK' -or (Invoke-LocalData exec redis '--' redis-cli -h redis GET test496) -ne 'ready'){throw 'Redis mismatch'}
  Write-Output 'PASS: PostgreSQL transaction and Redis SET/GET through ClusterIP'
} finally {
  Invoke-LocalData delete namespace $ns --timeout=120s
}
