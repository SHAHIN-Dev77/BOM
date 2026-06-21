$file = 'D:\Web Development\BOM\src\app\parts\PartsClient.tsx'
$lines = Get-Content $file
# Remove line 85 (index 84)
$newLines = $lines[0..83] + $lines[85..($lines.Length-1)]
$newLines | Set-Content $file -Encoding UTF8
Write-Host "Done"
