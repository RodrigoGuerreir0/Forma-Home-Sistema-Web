import { useState } from "react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";

export const DateField = ({ value, onChange, testid, clearable = true, placeholder = "Selecionar data" }) => {
  const [open, setOpen] = useState(false);
  const data = value ? parseISO(value) : undefined;
  const escolher = (d) => {
    if (d) onChange(format(d, "yyyy-MM-dd"));
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" data-testid={testid}
          className="group flex h-9 w-full items-center gap-2 rounded-md border border-input bg-white px-3 text-sm shadow-sm transition-colors hover:border-neutro-400 focus:outline-none focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-200">
          <CalendarDays className="h-4 w-4 text-neutro-400 shrink-0" />
          <span className={`flex-1 text-left tnum ${data ? "text-neutro-900" : "text-neutro-400"}`}>
            {data ? format(data, "dd/MM/yyyy") : placeholder}
          </span>
          {clearable && data && (
            <span role="button" aria-label="Limpar data" className="rounded p-0.5 text-neutro-400 hover:bg-neutro-100 hover:text-neutro-700"
              onClick={(e) => { e.stopPropagation(); onChange(""); }} data-testid={`${testid}-limpar`}>
              <X className="h-3.5 w-3.5" />
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" locale={ptBR} selected={data} defaultMonth={data} onSelect={escolher} initialFocus />
        <div className="flex justify-between border-t px-3 py-2">
          <Button variant="ghost" size="sm" onClick={() => escolher(new Date())} data-testid={`${testid}-hoje`}>Hoje</Button>
          {clearable && <Button variant="ghost" size="sm" onClick={() => { onChange(""); setOpen(false); }}>Limpar</Button>}
        </div>
      </PopoverContent>
    </Popover>
  );
};
