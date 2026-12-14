#requires -Version 7.4
# Use native pipelines to pass unmodified binary RGB frames to FFmpeg.
param(
    [string]$Zig = 'zig',
    [string]$FFmpeg = 'ffmpeg',
    [string]$OutputDir = (Join-Path $PSScriptRoot '../../previews/portraits-v3'),
    [ValidateSet('W','A','B','C','D','E','F','G','H','I','All')]
    [string[]]$Clips = @('E','F','G','H','I')
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$target = [IO.Path]::GetFullPath($OutputDir, $PWD.Path)
[void][IO.Directory]::CreateDirectory($target)
$names = '欢迎 W','待机 A','待机 B','待机 C','待机 D','关注输入 E','生成中 F','生成中 G','生成成功 H','生成失败 I'
$seconds = 6,9,9,8,7,5,7,6,3,5
$work = [IO.Directory]::CreateTempSubdirectory('portrait-').FullName
function Confirm-Frames([string]$Path,[int]$Count) {
    $progress = & $FFmpeg -nostdin -v error -xerror -progress pipe:1 -i $Path -map 0:v -f null -
    if ("frame=$Count" -notin $progress) { throw "Incomplete render of $Path" }
}
function Write-PortraitReel([int]$First,[string]$Title) {
    $start=0
    ';FFMETADATA1' | Set-Content "$work/chapters.txt" -Encoding utf8NoBOM
    $manifest=for ($i=$First; $i -lt $names.Length; $i++) {
        $end = $start + $seconds[$i]
        $name = $names[$i]
        "file '$i.mp4'"
        "[CHAPTER]`nTIMEBASE=1/1`nSTART=$start`nEND=$end`ntitle=$name" | Add-Content "$work/chapters.txt" -Encoding utf8NoBOM
        $start=$end
    }
    $manifest | Set-Content "$work/concat.txt" -Encoding ascii
    & $FFmpeg -nostdin -v error -xerror -f concat -i "$work/concat.txt" -f ffmetadata -i "$work/chapters.txt" `
        -map 0:v -map_chapters 1 -c copy -movflags +faststart "$work/reel$First.mp4"
    Confirm-Frames "$work/reel$First.mp4" ($start*30)
    Copy-Item -LiteralPath "$work/reel$First.mp4" -Destination "$target/$Title.mp4" -Force
    Get-Item -LiteralPath "$target/$Title.mp4" | Select-Object FullName,Length
}
try {
    $exe = Join-Path $work 'portrait.exe'
    & $Zig cc -x c++ -std=c++17 -Wall -fno-exceptions -fno-rtti -O3 "$PSScriptRoot/idle.cpp" -o $exe
    & $exe --curves > "$work/curves.csv"
    & $FFmpeg -nostdin -v error -i "$root/src/assets/hero-still.jpg" -frames:v 1 -pix_fmt rgb24 -f rawvideo "$work/source.rgb"
    foreach($tex in 'expression','smile','read'){
        & $FFmpeg -nostdin -v error -i "$PSScriptRoot/$tex.png" -frames:v 1 -pix_fmt rgb24 -f rawvideo "$work/$tex.rgb"
    }
    for ($i=0; $i -lt $names.Length; $i++) {
        $name = $names[$i]
        $encoded = Join-Path $work "$i.mp4"
        $letter = $name.Substring($name.Length-1)
        if ('All' -notin $Clips -and $letter -notin $Clips) {
            $prior = "$target/$name.mp4"
            if (!(Test-Path -LiteralPath $prior) -and $i -lt 5) { $prior="$root/previews/portraits-v2/$name.mp4" }
            if (Test-Path -LiteralPath $prior) { Copy-Item -LiteralPath $prior -Destination $encoded }
            continue
        }
        & $exe "$work/source.rgb" "$work/expression.rgb" "$work/smile.rgb" "$work/read.rgb" $i |
            & $FFmpeg -v error -xerror -f rawvideo -pixel_format rgb24 -video_size 1920x768 -framerate 30 -i pipe:0 `
                -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -colorspace bt709 -color_primaries bt709 -color_trc bt709 `
                -an -c:v libx264 -crf 17 -preset slow -g 90 -movflags +faststart $encoded
        Confirm-Frames $encoded ($seconds[$i]*30)
        Copy-Item -LiteralPath $encoded -Destination "$target/$name.mp4" -Force
        Get-Item -LiteralPath "$target/$name.mp4" | Select-Object FullName,Length
    }
    $missing = @(0..9 | Where-Object { !(Test-Path -LiteralPath "$work/$_.mp4") })
    if (!($missing | Where-Object { $_ -ge 5 })) { Write-PortraitReel 5 '后五段连播' }
    if ($missing.Count -eq 0) { Write-PortraitReel 0 '十段连播' }
    Copy-Item -LiteralPath "$work/curves.csv" -Destination "$target/curves.csv" -Force
} finally {
    if ([IO.Path]::GetDirectoryName($work) -eq [IO.Path]::TrimEndingDirectorySeparator([IO.Path]::GetTempPath()) -and
        [IO.Path]::GetFileName($work).StartsWith('portrait-')) {
        Get-ChildItem -LiteralPath $work -File | ForEach-Object { Remove-Item -LiteralPath $_.FullName }
        Remove-Item -LiteralPath $work
    }
}
