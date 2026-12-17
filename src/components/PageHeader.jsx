export const PageHeader = ({ title, subtitle, children }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
    <div>
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-neutro-900" data-testid="page-title">{title}</h1>
      {subtitle && <p className="text-sm text-neutro-500 mt-1">{subtitle}</p>}
    </div>
    {children && <div className="flex gap-2">{children}</div>}
  </div>
);
