param([string]$SourceImage = (Join-Path $PSScriptRoot '../branding/hd-manager-source.jpg'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$source = [System.Drawing.Image]::FromFile([System.IO.Path]::GetFullPath($SourceImage))
function Write-LogoPng([string]$RelativePath, [int]$Width, [int]$Height, [double]$Scale = 1, [bool]$Transparent = $false) {
    $destination = Join-Path $repoRoot $RelativePath
    [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($destination)) | Out-Null
    $bitmap = New-Object System.Drawing.Bitmap($Width, $Height)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
        if ($Transparent) { $graphics.Clear([System.Drawing.Color]::Transparent) }
        else { $graphics.Clear([System.Drawing.Color]::White) }
        $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $size = [Math]::Min($Width / $source.Width, $Height / $source.Height) * $Scale
        $drawWidth = [int][Math]::Round($source.Width * $size)
        $drawHeight = [int][Math]::Round($source.Height * $size)
        $rect = New-Object System.Drawing.Rectangle(([int](($Width - $drawWidth) / 2)), ([int](($Height - $drawHeight) / 2)), $drawWidth, $drawHeight)
        $graphics.DrawImage($source, $rect)
        $bitmap.Save($destination, [System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $graphics.Dispose(); $bitmap.Dispose() }
}
try {
    foreach ($public in @('public', 'development/hd-manager/application/public')) {
        Write-LogoPng "$public/brand/hd-manager-logo.png" 1254 1254
        Write-LogoPng "$public/brand/hd-manager-logo-compact.png" 512 512
        foreach ($size in @(32, 180, 192, 512)) { Write-LogoPng "$public/brand/hd-manager-icon-$size.png" $size $size }
        # A square inside the central 80%-diameter safe circle must be <= 56% wide.
        Write-LogoPng "$public/brand/hd-manager-icon-maskable-512.png" 512 512 0.56
    }
    Write-LogoPng 'electron/assets/hd-manager-icon.png' 256 256
    $iconSizes = @(16, 24, 32, 48, 64, 128, 256)
    $streams = @()
    foreach ($size in $iconSizes) {
        $temporary = Join-Path ([System.IO.Path]::GetTempPath()) ([System.IO.Path]::GetRandomFileName() + '.png')
        # Reuse the same renderer for each PNG-compressed ICO frame.
        $relative = [System.IO.Path]::GetRelativePath($repoRoot, $temporary)
        Write-LogoPng $relative $size $size
        $streams += ,([System.IO.File]::ReadAllBytes($temporary))
        [System.IO.File]::Delete($temporary)
    }
    $ico = [System.IO.File]::Create((Join-Path $repoRoot 'electron/assets/hd-manager-icon.ico'))
    $writer = New-Object System.IO.BinaryWriter($ico)
    try {
        $writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]$iconSizes.Length)
        $offset = 6 + 16 * $iconSizes.Length
        for ($i = 0; $i -lt $iconSizes.Length; $i++) {
            $dimension = $iconSizes[$i] % 256
            $writer.Write([byte]$dimension); $writer.Write([byte]$dimension)
            $writer.Write([byte]0); $writer.Write([byte]0)
            $writer.Write([uint16]1); $writer.Write([uint16]32)
            $writer.Write([uint32]$streams[$i].Length); $writer.Write([uint32]$offset)
            $offset += $streams[$i].Length
        }
        foreach ($bytes in $streams) { $writer.Write([byte[]]$bytes) }
    } finally { $writer.Dispose(); $ico.Dispose() }
    $densities = @{mdpi=48; hdpi=72; xhdpi=96; xxhdpi=144; xxxhdpi=192}
    foreach ($density in $densities.Keys) {
        $size = $densities[$density]
        $base = "android/app/src/main/res/mipmap-$density"
        Write-LogoPng "$base/ic_launcher.png" $size $size
        Write-LogoPng "$base/ic_launcher_round.png" $size $size 0.70
        $foreground = [int]($size * 2.25)
        # Android's safe circle has diameter 66dp in a 108dp foreground canvas.
        Write-LogoPng "$base/ic_launcher_foreground.png" $foreground $foreground 0.43 $true
    }
    Get-ChildItem -Path (Join-Path $repoRoot 'android/app/src/main/res/drawable*/splash.png') | ForEach-Object {
        $image = [System.Drawing.Image]::FromFile($_.FullName)
        $width = $image.Width; $height = $image.Height; $image.Dispose()
        Write-LogoPng ([System.IO.Path]::GetRelativePath($repoRoot, $_.FullName)) $width $height 0.50
    }
    Write-LogoPng 'ios-expo/assets/icon.png' 1024 1024
    Write-LogoPng 'ios-expo/assets/favicon.png' 48 48
    Write-LogoPng 'ios-expo/assets/splash-icon.png' 1024 1024 0.50 $true
    Write-LogoPng 'ios-expo/assets/android-icon-foreground.png' 512 512 0.43 $true
    $background = New-Object System.Drawing.Bitmap(512, 512)
    $graphics = [System.Drawing.Graphics]::FromImage($background)
    try {
        $graphics.Clear([System.Drawing.Color]::White)
        $background.Save((Join-Path $repoRoot 'ios-expo/assets/android-icon-background.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $graphics.Dispose(); $background.Dispose() }
} finally { $source.Dispose() }
Write-Output 'App branding generated from the supplied logo without cropping.'
