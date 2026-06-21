$file = 'D:\Web Development\BOM\src\app\parts\PartsClient.tsx'
$content = Get-Content $file -Raw

# Replace the entire map function body to avoid encoding issues with target content
# We search for the start of the map function and the start of the return statement

$pattern = '\{filteredParts\.map\(\(part: any, index: number\) => \{(?s:.*?)\n\s+return \('
$replacement = '{filteredParts.map((part: any, index: number) => {
              const isExpanded = expandedRows.has(part.id);
              const totalQty = part.rawMaterials?.[0]?.qty ?? null;
              
              const recipeSum = (part.rawMaterials || []).reduce((sum, rm) => sum + (Number(rm.recipe) || 0), 0);
              const scale = recipeSum > 1.1 ? 100 : 1;

              const totalOracle = (part.rawMaterials || []).reduce((sum, rm) => {
                const liveBomCons = (rm.total != null && rm.recipe != null) 
                  ? (Number(rm.total) * Number(rm.recipe) / scale)
                  : Number(rm.rmConsumptionBom);
                
                const liveOracleCons = (liveBomCons != null && rm.allowancePercent != null)
                  ? (liveBomCons * (Number(rm.allowancePercent) / 100))
                  : Number(rm.rmConsumptionOracle);
                
                return sum + (liveOracleCons || 0);
              }, 0);

              const uoms = [...new Set((part.rawMaterials || []).map((rm) => rm.uom).filter(Boolean))];
              return ('

$content = [regex]::Replace($content, $pattern, $replacement)

# Also fix the expanded table inner map
$innerPattern = '\{part\.rawMaterials\?\.map\(\(rm: any\) => \((?s:.*?)\n\s+return \('
$innerReplacement = ''''{part.rawMaterials?.map((rm: any) => {
                                  const liveBomCons = (rm.total != null && rm.recipe != null) 
                                    ? (Number(rm.total) * Number(rm.recipe) / scale)
                                    : Number(rm.rmConsumptionBom);
                                  
                                  const liveOracleCons = (liveBomCons != null && rm.allowancePercent != null)
                                    ? (liveBomCons * (Number(rm.allowancePercent) / 100))
                                    : Number(rm.rmConsumptionOracle);

                                  return (''''

# Using a simpler string replacement for the inner part if regex is too complex
$content = $content -replace '\{part\.rawMaterials\?\.map\(\(rm: any\) => \(', '{part.rawMaterials?.map((rm: any) => {
                                  const liveBomCons = (rm.total != null && rm.recipe != null) 
                                    ? (Number(rm.total) * Number(rm.recipe) / scale)
                                    : Number(rm.rmConsumptionBom);
                                  
                                  const liveOracleCons = (liveBomCons != null && rm.allowancePercent != null)
                                    ? (liveBomCons * (Number(rm.allowancePercent) / 100))
                                    : Number(rm.rmConsumptionOracle);

                                  return ('

# Fix the closing braces for these maps
# This is tricky without a full parser, but let's try to target the specific table cells

$content = $content -replace '<td className="px-4 py-2 text-center text-gray-300">\{rm\.rmConsumptionBom != null && rm\.allowancePercent != null \? \(Number\(rm\.rmConsumptionBom\) \* \(Number\(rm\.allowancePercent\) / 100\)\)\.toFixed\(4\) : rm\.rmConsumptionOracle \?\? "-"\}(.*?)<\/td>', '<td className="px-4 py-2 text-center text-gray-300">{liveOracleCons ? liveOracleCons.toFixed(4) : "—"}</td>'

$content | Set-Content $file -Encoding UTF8
Write-Host "Done"
