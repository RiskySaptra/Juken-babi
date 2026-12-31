import { ui } from "../lib/ui";
import { Card, CardContent } from "./ui/card";
import type { LucideIcon } from "lucide-react";

type Props = {
  label: string;
  value: string;
  unit: string;
  change: string;
  icon: LucideIcon;
};

export function MetricCard({ label, value, unit, change, icon: Icon }: Props) {
  return (
    <Card className={ui("metric-card")}>
      <CardContent className={ui("metric-card-content")}>
        <div className={ui("metric-top")}>
          <span>{label}</span>
          <Icon className={ui("metric-icon")} aria-hidden="true" />
        </div>
        <div className={ui("metric-value")}>
          {value}
          <small className={ui("metric-unit")}>{unit}</small>
        </div>
        <div className={ui("metric-change")}>
          <i /> {change}
        </div>
      </CardContent>
    </Card>
  );
}

