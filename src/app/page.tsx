import { redirect } from 'next/navigation';

/** Até a tela Hoje existir, a raiz leva à Rotina. */
export default function Home() {
  redirect('/rotina');
}
