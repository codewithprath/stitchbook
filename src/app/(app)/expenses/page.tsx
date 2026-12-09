import { redirect } from "next/navigation";

export default async function ExpensesRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;
  redirect(month ? `/investments?month=${encodeURIComponent(month)}` : "/investments");
}
