import { aggregateEvents } from "@/lib/aggregator";
import { CircuitApp } from "@/components/CircuitApp";

export const revalidate = 600;

export default async function HomePage() {
  const initialData = await aggregateEvents();
  return <CircuitApp initialData={initialData} />;
}
