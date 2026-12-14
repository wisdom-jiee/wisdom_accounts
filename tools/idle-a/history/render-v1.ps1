#requires -Version 7.4
# PowerShell 7.4 preserves binary data between native pipeline stages.
param(
    [string]$Zig = 'zig',
    [string]$FFmpeg = 'ffmpeg',
    [string]$Output = (Join-Path $PSScriptRoot '../../previews/待机 A.mp4')
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$work = New-TemporaryFile
$dir = New-Item -ItemType Directory -Path ($work.FullName + '.build')
Remove-Item -LiteralPath $work.FullName
try {
    $exe = Join-Path $dir.FullName 'idle.exe'
    $portrait = Join-Path $dir.FullName 'portrait.rgb'
    $texture = Join-Path $dir.FullName 'expression.rgb'
    $encoded = Join-Path $dir.FullName 'preview.mp4'
    & $Zig cc -x c++ -std=c++17 -Wall -fno-exceptions -fno-rtti -O3 "$PSScriptRoot/idle.cpp" -o $exe
    & $FFmpeg -nostdin -v error -i "$root/src/assets/hero-still.jpg" -frames:v 1 -pix_fmt rgb24 -f rawvideo $portrait
    & $FFmpeg -nostdin -v error -i "$PSScriptRoot/expression.png" -frames:v 1 -pix_fmt rgb24 -f rawvideo $texture
    & $exe $portrait $texture |
        & $FFmpeg -v error -xerror -f rawvideo -pixel_format rgb24 -video_size 1920x768 -framerate 30 -i pipe:0 `
            -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -colorspace bt709 -color_primaries bt709 -color_trc bt709 `
            -an -c:v libx264 -crf 16 -preset slow -g 270 -movflags +faststart $encoded
    $progress = & $FFmpeg -nostdin -v error -xerror -progress pipe:1 -i $encoded -f null -
    if ('frame=270' -notin $progress) { throw 'Incomplete render' }
    $target = [IO.Path]::GetFullPath($Output, $PWD.Path)
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target))
    Copy-Item -LiteralPath $encoded -Destination $target -Force
    Get-Item -LiteralPath $target | Select-Object FullName,Length
} finally {
    # Only this invocation's generated files.
    foreach ($file in @($portrait,$texture,$encoded,$exe,"$exe.obj","$exe.pdb")) {
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
    }
    if (-not (Get-ChildItem -LiteralPath $dir.FullName -Force)) { Remove-Item -LiteralPath $dir.FullName }
}
