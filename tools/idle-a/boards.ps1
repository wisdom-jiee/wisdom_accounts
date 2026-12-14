#requires -Version 7.4
param(
    [string]$FFmpeg = 'ffmpeg',
    [string]$OutputDir = (Join-Path $PSScriptRoot '../../previews/portraits-v3')
)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
# Zero-based frames, left-to-right then top-to-bottom. Include every boundary.
$take = [ordered]@{
    '欢迎 W'    = 0,17,34,44,50,72,117,179
    '待机 A'    = 0,42,70,101,134,183,229,269
    '待机 B'    = 0,27,40,80,125,176,205,269
    '待机 C'    = 0,39,70,104,131,157,192,239
    '待机 D'    = 0,44,61,84,108,133,179,209
    '关注输入 E' = 0,12,32,57,76,88,109,149
    '生成中 F'   = 0,16,37,71,100,129,161,209
    '生成中 G'   = 0,23,53,73,82,107,135,179
    '生成成功 H' = 0,7,14,19,29,47,67,89
    '生成失败 I' = 0,12,31,46,58,76,112,149
}
$dir=Join-Path $OutputDir 'keyframes'
[void][IO.Directory]::CreateDirectory($dir)
foreach($name in $take.Keys){
    $file=Join-Path $OutputDir "$name.mp4"
    if(!(Test-Path -LiteralPath $file)){ $file=Join-Path $PSScriptRoot "../../previews/portraits-v2/$name.mp4" }
    $expr=($take[$name] | ForEach-Object {"eq(n,$_)"}) -join '+'
    $vf="select='$expr',crop=640:768:626:0,scale=320:384:flags=lanczos,tile=4x2:padding=2:color=white"
    & $FFmpeg -nostdin -v error -xerror -y -i $file -vf $vf -frames:v 1 -q:v 2 "$dir/$name.jpg"
}
