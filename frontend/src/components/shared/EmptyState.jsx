export default function EmptyState({ icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      {icon && <div className="text-4xl mb-3 opacity-50">{icon}</div>}
      <p className="font-display font-semibold text-on-surface">{title}</p>
      {description && (
        <p className="text-sm text-on-surface-variant mt-1 max-w-xs">{description}</p>
      )}
    </div>
  )
}
