$file = 'D:\Web Development\BOM\src\app\parts\PartsClient.tsx'
$lines = Get-Content $file
# Line 118 is index 117 (0-based) - replace the qty cell
$lines[117] = '                    <td className="px-3 py-3 text-center">'
$lines[118] = '                      {totalQty != null ? <><span className="text-white font-semibold text-xs">{totalQty}</span><span className="text-gray-500 text-[9px] ml-0.5">pcs</span></> : <span className="text-gray-600">-</span>}'
$lines[119] = '                    </td>'
$lines | Set-Content $file -Encoding UTF8
Write-Host "Done"
