[CmdletBinding()]
param(
    [ValidatePattern('^[a-z][a-z0-9-]{4,28}[a-z0-9]$')]
    [string]$ProjectId = 'sda-1coe-496',
    [switch]$Apply
)

$ErrorActionPreference = 'Stop'
$topic = 'coe-life-ended'
$subscriptions = @('coe-summary-sub', 'coe-stats-sub')
$topicPath = "projects/$ProjectId/topics/$topic"

if (-not $Apply) {
    Write-Output "Offline preview only: $topicPath"
    foreach ($name in $subscriptions) {
        Write-Output "  -> $name (pull)"
    }
    return
}

function Invoke-CoePubSub {
    param([string[]]$Arguments)
    $result = & gcloud pubsub @Arguments "--project=$ProjectId" --quiet
    if ($LASTEXITCODE -ne 0) {
        throw "gcloud failed: pubsub $Arguments (project $ProjectId)"
    }
    return $result
}

# Check existing bindings before creating anything. Never replace a subscription.
$existing = @{}
$rows = Invoke-CoePubSub -Arguments @('subscriptions', 'list', '--format=json(name,topic)')
foreach ($row in ($rows -join "`n" | ConvertFrom-Json)) {
    $existing[$row.name] = $row.topic
}
foreach ($name in $subscriptions) {
    $path = "projects/$ProjectId/subscriptions/$name"
    if ($existing.ContainsKey($path) -and $existing[$path] -cne $topicPath) {
        throw "$path already points to another topic."
    }
}

$topics = Invoke-CoePubSub -Arguments @('topics', 'list', '--format=value(name)')
if ($topics -cnotcontains $topicPath) {
    Invoke-CoePubSub -Arguments @('topics', 'create', $topic)
}
foreach ($name in $subscriptions) {
    if (-not $existing.ContainsKey("projects/$ProjectId/subscriptions/$name")) {
        Invoke-CoePubSub -Arguments @('subscriptions', 'create', $name, "--topic=$topic")
    }
}
Write-Output "Ready: $topicPath -> $($subscriptions -join ', ')"
