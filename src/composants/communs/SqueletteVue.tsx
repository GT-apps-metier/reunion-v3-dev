/**
 * Squelette de chargement fluide affiché pendant le code-splitting d'une vue.
 */
export function SqueletteVue() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-48 rounded-lg bg-[#D3D8E0]/70" />
          <div className="h-3 w-72 rounded bg-[#D3D8E0]/50" />
        </div>
        <div className="h-8 w-32 rounded-lg bg-[#D3D8E0]/60" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-20 rounded-xl border border-[#D3D8E0]/60 bg-white p-4">
            <div className="h-3 w-20 rounded bg-[#D3D8E0]/60" />
            <div className="mt-3 h-6 w-12 rounded bg-[#D3D8E0]/70" />
          </div>
        ))}
      </div>

      <div className="space-y-2.5">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-16 rounded-xl border border-[#D3D8E0]/60 bg-white p-4" />
        ))}
      </div>
    </div>
  )
}
