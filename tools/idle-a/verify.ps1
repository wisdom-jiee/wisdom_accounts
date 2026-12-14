#requires -Version 7.4
param(
    [string]$FFmpeg = 'ffmpeg',
    [string]$OutputDir = (Join-Path $PSScriptRoot '../../previews/portraits-v3')
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$names = '欢迎 W','待机 A','待机 B','待机 C','待机 D','关注输入 E','生成中 F','生成中 G','生成成功 H','生成失败 I'
$seconds = 6,9,9,8,7,5,7,6,3,5

function Confirm-Video([string]$Name, [int]$Duration) {
    $path = Join-Path $OutputDir "$Name.mp4"
    $log = & $FFmpeg -nostdin -hide_banner -nostats -xerror -progress pipe:1 -i $path `
        -map 0:v:0 -fps_mode passthrough -f null - 2>&1
    $video = $log | Where-Object { $_ -match 'Stream #.*Video:' } | Select-Object -First 1
    $frames = $log | Where-Object { $_ -match '^frame=\d+$' } | Select-Object -Last 1
    $time = $log | Where-Object { $_ -match '^out_time_us=\d+$' } | Select-Object -Last 1
    if ($video -notmatch '\b1920x768\b.*\b30 fps\b' -or $frames -ne "frame=$($Duration*30)" -or
        $time -ne "out_time_us=$($Duration*1000000)") {
        throw "Unexpected video format or duration in $path ($video, $frames, $time)"
    }
    Write-Output "$Name   1920x768   30 fps   $Duration s   $frames"
}

for ($i=5; $i -lt $names.Count; $i++) { Confirm-Video $names[$i] $seconds[$i] }
Confirm-Video '后五段连播' ($seconds[5..9] | Measure-Object -Sum).Sum
Confirm-Video '十段连播' ($seconds | Measure-Object -Sum).Sum

# Decode only the two boundary frames per join into tblend. Discard the
# differences between nonadjacent pairs, then measure absolute luma error.
$boundary = 0
$pairs = for ($i=0; $i -lt $names.Count-1; $i++) {
    $boundary += $seconds[$i]*30
    "between(n,$($boundary-1),$boundary)"
}
$filter = "select='$($pairs -join '+')',setpts=N/(30*TB),tblend=all_mode=difference," +
    "select='not(mod(n,2))',signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG:file=-"
$report = & $FFmpeg -nostdin -v error -xerror -i (Join-Path $OutputDir '十段连播.mp4') `
    -map 0:v:0 -vf $filter -f null -
$values = @($report | Where-Object { $_ -match '^lavfi\.signalstats\.YAVG=' })
if ($values.Count -ne $pairs.Count) { throw 'Missing boundary measurements' }
for ($i=0; $i -lt $values.Count; $i++) {
    $delta = [double]($values[$i].Split('=')[1])
    Write-Output ("{0} -> {1}   mean |ΔY| = {2:F4} / 255" -f $names[$i],$names[$i+1],$delta)
}
