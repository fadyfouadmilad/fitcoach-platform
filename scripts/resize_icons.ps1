Add-Type -AssemblyName System.Drawing

function Resize-Image {
    param (
        [string]$InputPath,
        [string]$OutputPath,
        [int]$Width,
        [int]$Height
    )
    
    $src = [System.Drawing.Image]::FromFile($InputPath)
    $dest = New-Object System.Drawing.Bitmap($Width, $Height)
    $g = [System.Drawing.Graphics]::FromImage($dest)
    
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    
    $g.DrawImage($src, 0, 0, $Width, $Height)
    
    $dest.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    
    $g.Dispose()
    $dest.Dispose()
    $src.Dispose()
}

$logoPath = "c:\Users\CoreX\OneDrive\Desktop\project college\ahmed hashim project\fitness-coaching-platform\frontend\images\logo\logo.png"
$publicDir = "c:\Users\CoreX\OneDrive\Desktop\project college\ahmed hashim project\fitness-coaching-platform\public"

if (!(Test-Path $publicDir)) {
    New-Item -ItemType Directory -Force -Path $publicDir
}

Resize-Image -InputPath $logoPath -OutputPath "$publicDir\icon-192.png" -Width 192 -Height 192
Resize-Image -InputPath $logoPath -OutputPath "$publicDir\icon-512.png" -Width 512 -Height 512
Resize-Image -InputPath $logoPath -OutputPath "$publicDir\apple-touch-icon.png" -Width 180 -Height 180
Resize-Image -InputPath $logoPath -OutputPath "$publicDir\favicon.png" -Width 32 -Height 32
Write-Output "Successfully resized PWA icons!"
