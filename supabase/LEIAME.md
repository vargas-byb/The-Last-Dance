Cosméticos: tabela `tld_cosmeticos` e funções `tld_usar_cosmetico(p_nick, p_capa)` e `tld_cosmeticos()` (migração `tld_cosmeticos`, já aplicada).
Uma capa nova comum precisa entrar também no `check` da coluna `capa`.

Capas exclusivas (`byb`, `coroa`): tabela `tld_exclusivas` (`migrations/tld_exclusivas.sql`) e função `functions/tld-exclusiva`.
Elas **não** entram no `check` de `tld_cosmeticos`, senão qualquer um poderia equipar.
Limite conhecido: com `online-mode=false` no servidor, quem entrar com o nick do dono enquanto o dono joga em outro lugar aparece com a capa.
