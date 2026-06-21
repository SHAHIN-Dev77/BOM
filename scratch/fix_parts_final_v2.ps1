$file = 'D:\Web Development\BOM\src\app\parts\PartsClient.tsx'
$content = Get-Content $file -Raw

# 1. Update outer map variables
$outerPattern = '\{filteredParts\.map\(\(part: any, index: number\) => \{\s+const isExpanded = expandedRows\.has\(part\.id\);'
$outerReplacement = '{filteredParts.map((part: any, index: number) => {
              const isExpanded = expandedRows.has(part.id);
              const totalQty = part.rawMaterials?.[0]?.qty ?? null;
              const recipeSum = (part.rawMaterials || []).reduce((sum, rm) => sum + (Number(rm.recipe) || 0), 0);
              const scale = recipeSum > 1.1 ? 100 : 1;'
$content = [regex]::Replace($content, $outerPattern, $outerReplacement)

# 2. Update totalOracle calculation in summary row
$oraclePattern = 'const totalOracle = \(part\.rawMaterials \|\| \[\]\)\.reduce\(\(sum: number, rm: any\) => \{.*?\}, 0\);'
$oracleReplacement = 'const totalOracle = (part.rawMaterials || []).reduce((sum: number, rm: any) => {
                const liveBomCons = (rm.total != null && rm.recipe != null) 
                  ? (Number(rm.total) * Number(rm.recipe) / scale)
                  : Number(rm.rmConsumptionBom);
                const liveOracleCons = (liveBomCons != null && rm.allowancePercent != null)
                  ? (liveBomCons * (Number(rm.allowancePercent) / 100))
                  : Number(rm.rmConsumptionOracle);
                return sum + (liveOracleCons || 0);
              }, 0);'
$content = [regex]::Replace($content, $oraclePattern, $oracleReplacement, [System.Text.RegularExpressions.RegexOptions]::Singleline)

# 3. Update inner map (Raw Materials Detail)
$innerPattern = '\{part\.rawMaterials\?\.map\(\(rm: any\) => \((?s:.*?)\n\s+\)\)\}'
$innerReplacement = '{part.rawMaterials?.map((rm: any) => {
                                  const liveBomCons = (rm.total != null && rm.recipe != null) 
                                    ? (Number(rm.total) * Number(rm.recipe) / scale)
                                    : Number(rm.rmConsumptionBom);
                                  
                                  const liveOracleCons = (liveBomCons != null && rm.allowancePercent != null)
                                    ? (liveBomCons * (Number(rm.allowancePercent) / 100))
                                    : Number(rm.rmConsumptionOracle);

                                  return (
                                  <tr key={rm.id} className="hover:bg-gray-800/30 transition-colors">
                                    <td className="px-4 py-2 font-medium text-gray-200">{rm.rawMaterialName || "—"}</td>
                                    <td className="px-4 py-2 text-gray-400 font-mono tracking-tight">{rm.itemCode || "—"}</td>
                                    <td className="px-4 py-2 text-gray-500 font-mono">{rm.sfgCode || "—"}</td>
                                    <td className="px-4 py-2 text-center text-gray-300">{rm.qty ?? "—"}</td>
                                    <td className="px-4 py-2 text-center text-gray-300">{rm.consumption ?? "—"}</td>
                                    <td className="px-4 py-2 text-right">
                                      <span className="text-emerald-400 font-bold bg-emerald-400/5 px-1.5 py-0.5 rounded border border-emerald-400/10">
                                        {rm.total ?? "—"}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2 text-center text-gray-400">{rm.allowancePercent !== null ? `${rm.allowancePercent}%` : "—"}</td>
                                    <td className="px-4 py-2 text-center text-gray-300">{liveOracleCons ? liveOracleCons.toFixed(4) : "—"}</td>
                                    <td className="px-4 py-2 text-center text-gray-500 uppercase font-bold">{rm.uom || "—"}</td>
                                  </tr>
                                );
                                })}'
$content = [regex]::Replace($content, $innerPattern, $innerReplacement)

$content | Set-Content $file -Encoding UTF8
Write-Host "Done"
