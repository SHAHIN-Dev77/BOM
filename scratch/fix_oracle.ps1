$file = 'D:\Web Development\BOM\src\app\parts\PartsClient.tsx'
$lines = Get-Content $file
$lines[183] = '                                     <td className="px-4 py-2 text-center text-gray-300">{rm.rmConsumptionBom != null && rm.allowancePercent != null ? (Number(rm.rmConsumptionBom) * (Number(rm.allowancePercent) / 100)).toFixed(4) : rm.rmConsumptionOracle ?? "-"}</td>'
$lines | Set-Content $file -Encoding UTF8
Write-Host "Done"
