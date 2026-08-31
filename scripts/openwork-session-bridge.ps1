# OpenWork UI Bridge Controller
# Uses the local UI-control bridge exposed by the desktop app.
# Discovery file: %APPDATA%\com.differentai.openwork\openwork-ui-control.json

param(
    [string]$Action = "snapshot",       # snapshot | list | read | focus | settext | send | newtask
    [string]$SessionId,                  # target session (for focus/read)
    [string]$Text,                       # text for settext / newtask title+prompt
    [string]$Title = "Bridge session",
    [int]$Count = 10                     # transcript read depth
)

$DiscoveryPath = "$env:APPDATA\com.differentai.openwork\openwork-ui-control.json"
if (-not (Test-Path $DiscoveryPath)) {
    Write-Error "Discovery file not found: $DiscoveryPath. OpenWork desktop not running?"
    exit 1
}

$Disc  = Get-Content $DiscoveryPath -Raw | ConvertFrom-Json
$Base  = $Disc.baseUrl
$Token = $Disc.token
$Hdr   = @{ Authorization = "Bearer $Token" }

function Call-Bridge($actionId, $args) {
    $body = @{ actionId = $actionId }
    if ($args) { $body.args = $args }
    $json = $body | ConvertTo-Json -Depth 10
    Invoke-RestMethod -Uri "$Base/execute" -Method Post -Headers $Hdr -Body $json -ContentType "application/json" -TimeoutSec 30
}

switch ($Action) {
    "snapshot" {
        Invoke-RestMethod -Uri "$Base/snapshot" -Headers $Hdr -TimeoutSec 15
    }
    "list" {
        Call-Bridge "session.list_sessions" $null
    }
    "read" {
        if (-not $SessionId) { Write-Error "Need -SessionId"; exit 1 }
        # Backend read (no UI change) — uses openwork-server semantic query if available
        # Falls back to UI transcript read if bridge routes it through focused session
        Call-Bridge "session.read" @{ sessionId = $SessionId; count = $Count }
    }
    "focus" {
        if (-not $SessionId) { Write-Error "Need -SessionId"; exit 1 }
        # WARNING: changes screen
        Call-Bridge "workbench.session.focus" @{ sessionId = $SessionId }
    }
    "settext" {
        if (-not $Text) { Write-Error "Need -Text"; exit 1 }
        # Only affects CURRENTLY VISIBLE session's composer
        Call-Bridge "composer.set_text" @{ text = $Text }
    }
    "send" {
        Call-Bridge "composer.send" $null
    }
    "newtask" {
        Call-Bridge "session.create_task" $null
    }
    default {
        Write-Error "Unknown action: $Action"
        exit 1
    }
}
