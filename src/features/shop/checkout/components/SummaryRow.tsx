type SummaryRowProps = Readonly<{ label: string; value: string }>

export function SummaryRow({ label, value }: SummaryRowProps) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}
