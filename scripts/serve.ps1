param(
    [int]$Port = 5173
)

$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path.TrimEnd("\")
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
$mime = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "text/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
}

function Send-Response {
    param(
        [System.IO.Stream]$Stream,
        [int]$Status,
        [string]$Reason,
        [string]$ContentType,
        [byte[]]$Body
    )

    $headers = "HTTP/1.1 $Status $Reason`r`nContent-Type: $ContentType`r`nContent-Length: $($Body.Length)`r`nConnection: close`r`n`r`n"
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
    $Stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($Body.Length -gt 0) {
        $Stream.Write($Body, 0, $Body.Length)
    }
}

try {
    $listener.Start()
    Write-Host "Learning Zone: http://127.0.0.1:$Port"
    Write-Host "Press Ctrl+C to stop the server."

    while ($listener.Server.IsBound) {
        $client = $listener.AcceptTcpClient()
        try {
            $stream = $client.GetStream()
            $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
            $requestLine = $reader.ReadLine()
            do {
                $headerLine = $reader.ReadLine()
            } while ($null -ne $headerLine -and $headerLine.Length -gt 0)

            if ([string]::IsNullOrWhiteSpace($requestLine)) {
                Send-Response -Stream $stream -Status 400 -Reason "Bad Request" -ContentType "text/plain; charset=utf-8" -Body ([byte[]]@())
                continue
            }

            $parts = $requestLine.Split(" ")
            if ($parts.Length -lt 2 -or $parts[0] -ne "GET") {
                Send-Response -Stream $stream -Status 405 -Reason "Method Not Allowed" -ContentType "text/plain; charset=utf-8" -Body ([byte[]]@())
                continue
            }

            $url = [System.Uri]::new("http://127.0.0.1:$Port$($parts[1])")
            $relative = [System.Uri]::UnescapeDataString($url.AbsolutePath.TrimStart("/"))
            if ([string]::IsNullOrEmpty($relative)) {
                $relative = "index.html"
            }
            $target = [System.IO.Path]::GetFullPath((Join-Path $root $relative))
            if (-not $target.StartsWith($root + "\", [System.StringComparison]::OrdinalIgnoreCase)) {
                Send-Response -Stream $stream -Status 403 -Reason "Forbidden" -ContentType "text/plain; charset=utf-8" -Body ([byte[]]@())
                continue
            }
            if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
                Send-Response -Stream $stream -Status 404 -Reason "Not Found" -ContentType "text/plain; charset=utf-8" -Body ([byte[]]@())
                continue
            }

            $extension = [System.IO.Path]::GetExtension($target).ToLowerInvariant()
            $contentType = if ($mime.ContainsKey($extension)) { $mime[$extension] } else { "application/octet-stream" }
            $body = [System.IO.File]::ReadAllBytes($target)
            Send-Response -Stream $stream -Status 200 -Reason "OK" -ContentType $contentType -Body $body
        }
        catch {
            Write-Warning $_.Exception.Message
        }
        finally {
            if ($null -ne $stream) { $stream.Dispose(); $stream = $null }
            $client.Dispose()
        }
    }
}
finally {
    $listener.Stop()
}
