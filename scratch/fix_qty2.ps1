$file = 'D:\Web Development\BOM\src\app\parts\PartsClient.tsx'
$lines = Get-Content $file
# Fix: line 116 (0-based) is a duplicate opening <td> that we need to remove
# Lines 116-120 should be:
# 116: <td qty cell opening>  <- was the OLD cell
# 117: <td qty cell opening>  <- the NEW cell we wrote
# 118: content
# 119: closing td
# 120: <td oracle opening>

# Remove the duplicate at index 116
$newLines = $lines[0..115] + $lines[117..($lines.Length-1)]
$newLines | Set-Content $file -Encoding UTF8
Write-Host "Fixed. Total lines: $($newLines.Length)"
