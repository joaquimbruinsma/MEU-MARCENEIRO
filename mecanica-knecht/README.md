# Mecânica Knecht

Sistema de gestão da oficina (Next.js + Supabase).

## Como rodar
1. Crie um projeto novo no Supabase e rode, no SQL Editor, os dois arquivos de `supabase/migrations/` na ordem.
2. Crie seu usuário em Authentication > Users > Add user (ele será o único usuário e o admin).
3. Desative "Allow new users to sign up" em Authentication > Sign In / Providers.
4. Copie `.env.example` para `.env.local` e preencha a URL e a chave do projeto (Project Settings > API).
5. `npm install` e `npm run dev`, depois abra http://localhost:3000.

## Deploy
Suba o repositório no GitHub e importe na Vercel, cadastrando as mesmas duas variáveis de ambiente.
