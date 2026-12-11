# Rap Deck – mise en ligne

À faire de préférence sur PC.

## 1. Supabase (base de données)
1. Crée un projet (nom : rapdeck, région : Paris / West EU). Note bien le mot de passe de la base.
2. Menu **SQL Editor** > **New query** > colle tout le contenu de `supabase.sql` > **Run**. Il doit afficher « Success ».
3. Menu **Authentication** > **Sign In / Providers** > **Email** : désactive **Confirm email**, puis **Save**.
4. Menu **Project Settings** > **API** (ou **API Keys**) : copie la **Project URL** et la clé **anon public** (ou **publishable**).

## 2. GitHub (le code)
1. **New repository** > nom : `rap-deck` > Public ou Private > **Create**.
2. Clique **uploading an existing file**, glisse tout le contenu du dossier (y compris le dossier `js`), puis **Commit changes**.
3. Ouvre `config.js` sur GitHub > icône crayon > colle l'URL et la clé entre les guillemets > **Commit changes**.

## 3. Vercel (le site)
1. **Add New** > **Project** > importe `rap-deck`.
2. Framework Preset : **Other**. Ne touche à rien d'autre > **Deploy**.
3. Ton site est en ligne sur `rap-deck-xxx.vercel.app`. Chaque fois que tu modifies un fichier sur GitHub, Vercel met le site à jour tout seul.

## Sans config.js rempli
Le site marche en **mode démo** : la partie est sauvegardée sur l'appareil uniquement.
