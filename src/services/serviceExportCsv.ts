/**
 * Export CSV compatible Microsoft Excel (UTF-8 avec BOM + séparateur point-virgule).
 */
function echapperCelluleCsv(valeur: string | number | boolean | null | undefined): string {
  const texte = valeur === null || valeur === undefined ? '' : String(valeur)
  if (/[;"\r\n]/.test(texte)) {
    return `"${texte.replace(/"/g, '""')}"`
  }
  return texte
}

export function telechargerCsvExcel(
  nomFichier: string,
  entetes: string[],
  lignes: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const contenu = [
    entetes.map(echapperCelluleCsv).join(';'),
    ...lignes.map((ligne) => ligne.map(echapperCelluleCsv).join(';')),
  ].join('\r\n')

  const blob = new Blob([`\uFEFF${contenu}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nomFichier.endsWith('.csv') ? nomFichier : `${nomFichier}.csv`
  document.body.appendChild(lien)
  lien.click()
  document.body.removeChild(lien)
  URL.revokeObjectURL(url)
}
