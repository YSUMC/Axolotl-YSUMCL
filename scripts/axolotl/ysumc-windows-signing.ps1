# Windows publisher signing for the YSUMC skin site's x64 NSIS release.
# Without -BuildVersion or -VerifyInstaller this only checks prerequisites.
[CmdletBinding(DefaultParameterSetName = 'Check')]
param(
    [Parameter(Mandatory, ParameterSetName = 'Build')]
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string] $BuildVersion,
    [Parameter(Mandatory, ParameterSetName = 'Verify')]
    [string] $VerifyInstaller,
    [string] $CertificateThumbprint = $env:YSUMC_WINDOWS_CERT_THUMBPRINT,
    [string] $TimestampUrl = $env:YSUMC_WINDOWS_TIMESTAMP_URL
)

$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Windows is required.' }
$root = (Resolve-Path -LiteralPath "$PSScriptRoot/../..").Path
$archiveTool = Join-Path $env:ProgramFiles '7-Zip/7z.exe'
$thumbprint = ($CertificateThumbprint -replace '\s', '').ToUpperInvariant()

function Test-YsumcPublisher {
    param([string] $Path, [string] $Expected)
    $signature = Get-AuthenticodeSignature -LiteralPath $Path
    if ($signature.Status -ne 'Valid' -or $signature.SignatureType -ne 'Authenticode') {
        throw "Invalid Windows publisher signature ($($signature.Status)): $Path"
    }
    if (!$signature.TimeStamperCertificate) { throw "Missing trusted timestamp: $Path" }
    $signer = $signature.SignerCertificate
    if ($Expected -and $signer.Thumbprint -ne $Expected) {
        throw "Unexpected publisher certificate: $Path"
    }
    Write-Host "Verified $([IO.Path]::GetFileName($Path))  $($signer.Subject)"
    return $signer.Thumbprint
}

if ($PSCmdlet.ParameterSetName -ne 'Verify') {
    if ($thumbprint -notmatch '^[0-9A-F]{40}$') {
        throw 'Set YSUMC_WINDOWS_CERT_THUMBPRINT to the intended code signing certificate thumbprint.'
    }
    $cert = Get-ChildItem -Path Cert:\CurrentUser\My -CodeSigningCert |
        Where-Object { $_.Thumbprint -eq $thumbprint }
    if (!$cert -or !$cert.HasPrivateKey) {
        throw 'The selected code signing certificate with private key is unavailable in CurrentUser\My.'
    }
    if ($cert.Subject -eq $cert.Issuer -or !$cert.Verify()) {
        throw 'The issuer, validity or trust chain of the selected certificate could not be verified.'
    }
    $tsa = $TimestampUrl -as [uri]
    if (!$tsa.IsAbsoluteUri -or $tsa.Scheme -notin @('http', 'https') -or
        !$tsa.Host -or $tsa.UserInfo -or $tsa.Fragment) {
        throw 'Set YSUMC_WINDOWS_TIMESTAMP_URL to the RFC 3161 endpoint supplied by the issuer.'
    }
    if (!(Test-Path -LiteralPath $archiveTool -PathType Leaf)) { throw "Missing $archiveTool" }
    Write-Host "Publisher: $($cert.Subject)  Valid until: $($cert.NotAfter)"
    if ($PSCmdlet.ParameterSetName -eq 'Check') { return }

    $package = Get-Content -Raw -LiteralPath "$root/apps/app-frontend/package.json" | ConvertFrom-Json
    if ($package.version -cne $BuildVersion) { throw 'Set the release version before building.' }
    if (!$env:TAURI_SIGNING_PRIVATE_KEY) { throw 'The separate Tauri updater signing key is required.' }
    if ($env:VITE_LAUNCHER_BRAND -and $env:VITE_LAUNCHER_BRAND -ne 'ysumc') {
        throw 'This release command is for YSUMC only.'
    }
    $config = @{ bundle = @{ windows = @{
        certificateThumbprint = $thumbprint
        digestAlgorithm = 'sha256'
        timestampUrl = $tsa.AbsoluteUri
        tsp = $true
    } } } | ConvertTo-Json -Depth 4 -Compress

    # Let Tauri sign the final binaries while bundling, before it creates the updater .sig.
    $configPath = Join-Path ([IO.Path]::GetTempPath()) ("ysumc-" + [guid]::NewGuid() + ".json")
    Push-Location -LiteralPath "$root/apps/app"
    try {
        [IO.File]::WriteAllText($configPath, $config)
        & node ./node_modules/@tauri-apps/cli/tauri.js build --config tauri-release.conf.json `
            --config $configPath --bundles nsis --ci -- --locked
        if ($LASTEXITCODE -ne 0) { throw 'Signed NSIS build failed.' }
    } finally {
        Pop-Location
        Remove-Item -LiteralPath $configPath -ErrorAction SilentlyContinue
    }
    $VerifyInstaller = "$root/target/release/bundle/nsis/YSUMC Launcher_${BuildVersion}_x64-setup.exe"
    if (!(Test-Path -LiteralPath "$VerifyInstaller.sig" -PathType Leaf) -or
        !(Get-Content -LiteralPath "$VerifyInstaller.sig" -Raw).Trim()) {
        throw 'Missing Tauri updater signature.'
    }
}

$installer = (Resolve-Path -LiteralPath $VerifyInstaller).Path
$publisher = Test-YsumcPublisher $installer $thumbprint
if (!(Test-Path -LiteralPath $archiveTool -PathType Leaf)) { throw "Missing $archiveTool" }
$temp = Join-Path ([IO.Path]::GetTempPath()) ("ysumc-verify-" + [guid]::NewGuid())
$members = @('YSUMC Launcher.exe', 'uninstall.exe')
New-Item -ItemType Directory -Path $temp | Out-Null
try {
    & $archiveTool e "-o$temp" $installer @members | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read the NSIS package.' }
    foreach ($name in $members) {
        $null = Test-YsumcPublisher (Join-Path $temp $name) $publisher
    }
} finally {
    foreach ($name in $members) {
        Remove-Item -LiteralPath (Join-Path $temp $name) -ErrorAction SilentlyContinue
    }
    [IO.Directory]::Delete($temp)
}
Get-FileHash -LiteralPath $installer -Algorithm SHA256
