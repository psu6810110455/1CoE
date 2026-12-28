param(
    [ValidateSet('Preview', 'Autoscaling', 'Traffic')]
    [string]$Test = 'Preview'
)
$ErrorActionPreference = 'Stop'
if ($Test -eq 'Preview') {
    Write-Output 'Preview only. Use -Test Autoscaling or -Test Traffic on docker-desktop/default.'
    return
}

function Invoke-LocalKube {
    & kubectl --context=docker-desktop --namespace=default @args
    if ($LASTEXITCODE -ne 0) { throw "kubectl failed: $args" }
}

function Get-CoeHpa {
    Invoke-LocalKube get hpa coe-web -o json | ConvertFrom-Json
}

function Get-ReadyPods {
    $pods = Invoke-LocalKube get pods -l app=coe-web -o json | ConvertFrom-Json
    foreach ($pod in $pods.items) {
        if (!$pod.metadata.deletionTimestamp -and
            ($pod.status.conditions | Where-Object { $_.type -eq 'Ready' -and $_.status -eq 'True' })) {
            $pod.metadata.name
        }
    }
}

function Wait-CoePods([int]$Count, [int]$Seconds) {
    $end = (Get-Date).AddSeconds($Seconds)
    do {
        $names = @(Get-ReadyPods)
        $h = Get-CoeHpa
        Write-Host "$(Get-Date -Format HH:mm:ss) Ready=$($names.Count) HPA desired=$($h.status.desiredReplicas)"
        if ($names.Count -eq $Count -and $h.status.desiredReplicas -eq $Count) { return $names }
        Start-Sleep -Seconds 5
    } while ((Get-Date) -lt $end)
    throw "Timed out waiting for $Count ready pods. Inspect describe hpa coe-web."
}

$web = Invoke-LocalKube get deployment coe-web -o json | ConvertFrom-Json
$hpa = Get-CoeHpa
if ($web.spec.template.spec.containers[0].image -ne 'nginx:stable-alpine' -or
    $hpa.spec.scaleTargetRef.name -ne 'coe-web' -or $hpa.spec.minReplicas -ne 1 -or
    $hpa.spec.maxReplicas -ne 3) { throw 'Expected the local Nginx demo with HPA 1-3.' }

if ($Test -eq 'Autoscaling') {
    Invoke-LocalKube top pods -l app=coe-web
    $start = @(Wait-CoePods 1 420)
    Write-Host 'Generating CPU load for 90 seconds. Watch HPA in a second terminal.'
    # BusyBox timeout may return 143 when it terminates yes.
    & kubectl --context=docker-desktop --namespace=default exec $start[0] -- sh -c 'timeout 90 yes > /dev/null'
    if ($LASTEXITCODE -notin 0, 143, 124) { throw "Load failed: $LASTEXITCODE" }
    Wait-CoePods 3 90
    Wait-CoePods 1 480
    Invoke-LocalKube describe hpa coe-web
    return
}

$service = Invoke-LocalKube get service coe-web -o json | ConvertFrom-Json
if ($service.spec.type -ne 'LoadBalancer' -or $service.spec.ports[0].port -ne 80 -or
    $service.spec.selector.app -ne 'coe-web') { throw 'Expected coe-web LoadBalancer on port 80.' }
$id = [guid]::NewGuid().ToString('N')
try {
    Invoke-LocalKube patch hpa coe-web --type=merge -p 'spec: {minReplicas: 3}'
    $names = @(Wait-CoePods 3 120)
    Invoke-LocalKube get endpointslices -l kubernetes.io/service-name=coe-web
    Write-Host "Test ID: $id"
    foreach ($i in 1..30) {
        $code = & curl.exe --noproxy '*' -sS --max-time 5 -o NUL -w '%{http_code}' "http://localhost/?test=$id&id=$i"
        if ($LASTEXITCODE -ne 0 -or $code -ne '200') { throw "Request $i failed: $code" }
    }
    Start-Sleep -Seconds 2
    $seen = @()
    $counts = foreach ($name in $names) {
        $hits = @(Invoke-LocalKube logs $name --since=10m | Select-String "GET /\?test=$id&id=(\d+) HTTP/\S+.*? 200 ")
        foreach ($hit in $hits) { $seen += [int]$hit.Matches[0].Groups[1].Value }
        [pscustomobject]@{ Pod = $name; Requests = $hits.Count }
    }
    $counts | Format-Table | Out-Host
    if (($counts.Requests -contains 0) -or (Compare-Object (1..30) $seen)) {
        throw 'Expected IDs 1-30 exactly once and traffic on all three pods.'
    }
    Write-Output 'PASS: HTTP 200 for all 30 requests, verified across three pods.'
} finally {
    Invoke-LocalKube patch hpa coe-web --type=merge -p 'spec: {minReplicas: 1}'
    Invoke-LocalKube get hpa coe-web
}
