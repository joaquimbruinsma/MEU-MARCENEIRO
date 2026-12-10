import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function sair() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

const links = [["/", "Início"], ["/clientes", "Clientes"], ["/veiculos", "Veículos"], ["/ordens", "Ordens de serviço"]];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col gap-2 bg-petrol p-4 text-white md:w-60">
        <p className="mb-2 text-xl font-bold leading-tight">Mecânica<br />Knecht</p>
        <nav className="flex flex-wrap gap-1 md:flex-col">
          {links.map(([href, nome]) => (
            <Link key={href} href={href} className="rounded px-3 py-2 hover:bg-white/10">{nome}</Link>
          ))}
        </nav>
        <form action={sair} className="md:mt-auto">
          <button className="rounded px-3 py-2 text-white/80 hover:bg-white/10">Sair</button>
        </form>
      </aside>
      <main className="flex-1 overflow-x-auto p-6 md:p-10">{children}</main>
    </div>
  );
}
