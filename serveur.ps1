# Mes raccourcis - petit serveur local (Windows PowerShell)
#
# Sert l'interface sur http://127.0.0.1 et ecrit les fichiers dans le dossier
# "match" d'espanso. C'est le seul moyen d'ecrire vraiment dans ce dossier :
# un navigateur ouvert en file:// en est empeche par securite.
#
# Fichier volontairement en ASCII pur : Windows PowerShell 5.1 lit les scripts
# sans BOM en ANSI, et un tiret long ou un accent peut alors casser l'analyse.
#
# Lancement : lancer.cmd (ou : powershell -ExecutionPolicy Bypass -File serveur.ps1)

param(
  [int]$Port = 8731,
  [string]$MatchDir = (Join-Path $env:APPDATA 'espanso\match'),
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot 'app'
if (-not (Test-Path $root)) { Write-Host "Dossier app introuvable : $root"; exit 1 }
$root = (Resolve-Path $root).Path
if (-not (Test-Path $MatchDir)) { New-Item -ItemType Directory -Force -Path $MatchDir | Out-Null }
$MatchDir = (Resolve-Path $MatchDir).Path
$token = [guid]::NewGuid().ToString('N')

function Get-Mime([string]$path) {
  switch ([IO.Path]::GetExtension($path).ToLowerInvariant()) {
    '.html' { 'text/html; charset=utf-8' }
    '.js'   { 'text/javascript; charset=utf-8' }
    '.css'  { 'text/css; charset=utf-8' }
    '.svg'  { 'image/svg+xml' }
    '.woff2'{ 'font/woff2' }
    '.png'  { 'image/png' }
    '.json' { 'application/json; charset=utf-8' }
    default { 'application/octet-stream' }
  }
}

function Send-Response($stream, [string]$status, [string]$type, [byte[]]$body) {
  $head = "HTTP/1.1 $status`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nConnection: close`r`nCache-Control: no-store`r`n`r`n"
  $hb = [Text.Encoding]::ASCII.GetBytes($head)
  $stream.Write($hb, 0, $hb.Length)
  if ($body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
  $stream.Flush()
}

function Send-Text($stream, [string]$status, [string]$type, [string]$text) {
  Send-Response $stream $status $type ([Text.Encoding]::UTF8.GetBytes($text))
}

function Safe-Name([string]$name) {
  if ([string]::IsNullOrWhiteSpace($name)) { return $null }
  if ($name -match '[\\/:*?"<>|]') { return $null }
  if ($name -match '^\.') { return $null }
  return $name
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()
$url = "http://127.0.0.1:$Port/"

Write-Host ""
Write-Host "  Mes raccourcis - serveur local" -ForegroundColor Green
Write-Host "  Interface : $url"
Write-Host "  Dossier   : $MatchDir"
Write-Host ""
Write-Host "  Fermez cette fenetre pour arreter." -ForegroundColor DarkGray
Write-Host ""

if (-not $NoBrowser) { Start-Process $url }

while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $stream.ReadTimeout = 5000
    $ms = New-Object System.IO.MemoryStream
    $buffer = New-Object byte[] 8192
    $headerEnd = -1

    while ($headerEnd -lt 0) {
      $read = $stream.Read($buffer, 0, $buffer.Length)
      if ($read -le 0) { break }
      $ms.Write($buffer, 0, $read)
      $all = $ms.ToArray()
      $text = [Text.Encoding]::ASCII.GetString($all)
      $headerEnd = $text.IndexOf("`r`n`r`n")
      if ($all.Length -gt 1048576) { break }
    }

    $all = $ms.ToArray()
    $headerText = [Text.Encoding]::ASCII.GetString($all, 0, [Math]::Max($headerEnd, 0))
    $lines = $headerText -split "`r`n"
    $requestLine = $lines[0]
    if (-not $requestLine) { continue }
    $parts = $requestLine -split ' '
    $method = $parts[0]
    $target = $parts[1]

    $headers = @{}
    for ($i = 1; $i -lt $lines.Length; $i++) {
      $pos = $lines[$i].IndexOf(':')
      if ($pos -gt 0) {
        $headers[$lines[$i].Substring(0, $pos).Trim().ToLowerInvariant()] = $lines[$i].Substring($pos + 1).Trim()
      }
    }

    $contentLength = 0
    if ($headers.ContainsKey('content-length')) { [int]::TryParse($headers['content-length'], [ref]$contentLength) | Out-Null }

    $bodyBytes = New-Object byte[] $contentLength
    $already = [Math]::Max($all.Length - ($headerEnd + 4), 0)
    if ($already -gt $contentLength) { $already = $contentLength }
    if ($already -gt 0) { [Array]::Copy($all, $headerEnd + 4, $bodyBytes, 0, $already) }
    $remaining = $contentLength - $already
    while ($remaining -gt 0) {
      $read = $stream.Read($bodyBytes, $already, $remaining)
      if ($read -le 0) { break }
      $already += $read
      $remaining -= $read
    }
    $bodyText = [Text.Encoding]::UTF8.GetString($bodyBytes)

    $path = $target
    $query = ''
    $qi = $target.IndexOf('?')
    if ($qi -ge 0) { $path = $target.Substring(0, $qi); $query = $target.Substring($qi + 1) }
    $path = [Uri]::UnescapeDataString($path)

    if ($path.StartsWith('/api/')) {
      $sent = $headers['x-raccourcis-token']
      if ($sent -ne $token) {
        Send-Text $stream '403 Forbidden' 'application/json' '{"ok":false,"error":"token"}'
        continue
      }

      if ($path -eq '/api/ping') {
        $json = '{"ok":true,"dir":' + (ConvertTo-Json $MatchDir) + '}'
        Send-Text $stream '200 OK' 'application/json; charset=utf-8' $json
        continue
      }

      if ($path -eq '/api/list') {
        $files = @()
        Get-ChildItem -Path $MatchDir -File -ErrorAction SilentlyContinue |
          Where-Object { $_.Extension -match '^\.(ya?ml)$' } |
          ForEach-Object { $files += $_.Name }
        $json = '{"ok":true,"files":' + (ConvertTo-Json @($files) -Compress) + '}'
        Send-Text $stream '200 OK' 'application/json; charset=utf-8' $json
        continue
      }

      if ($path -eq '/api/read' -and $method -eq 'GET') {
        $name = $null
        foreach ($pair in $query.Split('&')) {
          $kv = $pair.Split('=', 2)
          if ($kv[0] -eq 'name' -and $kv.Length -eq 2) { $name = [Uri]::UnescapeDataString($kv[1]) }
        }
        $safe = Safe-Name $name
        $file = $null
        if ($safe) { $file = Join-Path $MatchDir $safe }
        if ($file -and (Test-Path $file)) {
          Send-Text $stream '200 OK' 'text/plain; charset=utf-8' ([IO.File]::ReadAllText($file))
        } else {
          Send-Text $stream '404 Not Found' 'application/json' '{"ok":false}'
        }
        continue
      }

      if ($path -eq '/api/save' -and $method -eq 'POST') {
        $target2 = Join-Path $MatchDir 'mes-raccourcis.yml'
        [IO.File]::WriteAllText($target2, $bodyText, (New-Object Text.UTF8Encoding($false)))
        Send-Text $stream '200 OK' 'application/json' '{"ok":true}'
        continue
      }

      Send-Text $stream '404 Not Found' 'application/json' '{"ok":false}'
      continue
    }

    if ($path -eq '/') { $path = '/index.html' }
    $relative = $path.TrimStart('/').Replace('/', [IO.Path]::DirectorySeparatorChar)
    $full = [IO.Path]::GetFullPath((Join-Path $root $relative))
    if (-not $full.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) {
      Send-Text $stream '403 Forbidden' 'text/plain' 'interdit'
      continue
    }
    if (-not (Test-Path $full)) {
      Send-Text $stream '404 Not Found' 'text/plain; charset=utf-8' 'fichier introuvable'
      continue
    }

    if ([IO.Path]::GetFileName($full) -eq 'index.html') {
      $html = [IO.File]::ReadAllText($full)
      $needle = '<meta name="raccourcis-token" content="">'
      $replacement = '<meta name="raccourcis-token" content="' + $token + '">'
      Send-Text $stream '200 OK' 'text/html; charset=utf-8' $html.Replace($needle, $replacement)
      continue
    }

    $bytes = [IO.File]::ReadAllBytes($full)
    Send-Response $stream '200 OK' (Get-Mime $full) $bytes
  }
  catch {
    # Une requete malformee ne doit pas arreter le serveur.
  }
  finally {
    try { $client.Close() } catch { }
  }
}
