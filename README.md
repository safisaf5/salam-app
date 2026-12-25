# Salam

Salam écoute ta récitation du Coran et te montre les mots à reprendre. Hafs et Warsh, sur iPhone et Android, gratuit et sans publicité.

<p>
  <img src="captures/recitation.png" width="200" alt="Al-Fatiha après une récitation : les mots justes en bleu">
  <img src="captures/faute.png" width="200" alt="Une faute ouverte : ce qui était attendu et ce qui a été entendu">
  <img src="captures/livre.png" width="200" alt="Une page du mushaf de Médine">
  <img src="captures/warsh.png" width="200" alt="Al-Fatiha récitée en Warsh">
</p>

Tu touches le micro et tu récites. Les mots justes passent en bleu, les fautes en rouge : touche un mot rouge pour réécouter ta voix et lire ce qui était attendu. Ta voix est analysée sur le téléphone, elle n'est envoyée nulle part.

Dans l'app aussi : le par cœur avec texte caché et révisions espacées, le suivi d'une prière rak'a par rak'a, le mushaf de Médine et le mushaf Warsh page par page, la traduction de Muhammad Hamidullah, le Tafsir d'Ibn Kathir en français (traduction nouvelle, abrégée, pas encore relue par un savant), 201 récits du Coran.

**Salam se trompe parfois.** C'est un modèle d'intelligence artificielle : il laisse passer des fautes et en signale qui n'en sont pas. Un madd trop court passe souvent sans remarque au dernier mot d'un verset. Il ne remplace pas un professeur qualifié.

## Installer

Les fichiers sont dans [la dernière version](https://github.com/safisaf5/salam-app/releases/latest).

### Android

Il faut Android 7 ou plus, sur un téléphone arm64 (presque tous depuis 2017).

1. Télécharge `Salam-1.2.7.apk` depuis le téléphone.
2. Ouvre le fichier. Android demande la permission d'installer des apps depuis ton navigateur : accepte.
3. Au Brésil, en Indonésie, à Singapour et en Thaïlande, Android refuse maintenant les apps dont l'auteur n'est pas enregistré chez Google. Passe alors par un ordinateur : `adb install Salam-1.2.7.apk`.

Si tu avais une version d'essai (1.1.0 ou avant), fais une sauvegarde dans l'app et désinstalle-la d'abord. Sinon Android refuse la nouvelle.

### iPhone et iPad

Il faut iOS 16.4 ou plus et un ordinateur.

**L'IPA n'est pas signée.** Un iPhone la refuse telle quelle : tu dois la signer avec ton propre identifiant Apple, par exemple avec [Sideloadly](https://sideloadly.io) ou [AltStore](https://altstore.io). Avec un identifiant gratuit, la signature tient 7 jours, puis il faut recommencer. Le widget peut ne pas marcher avec un identifiant gratuit.

### Vérifier le fichier

Compare l'empreinte du fichier avec celle de `SHA256SUMS.txt`, dans la même version :

```bash
shasum -a 256 Salam-1.2.7.apk
```

## Premier lancement

Garde une connexion la première fois : l'app télécharge les polices du Coran. Ensuite, réciter et être corrigé marche hors ligne. Pour lire tout le mushaf sans connexion : Réglages, Mise en page, Livre, « Télécharger tout le mushaf » (environ 190 Mo).

## Droits

Textes, polices, voix, modèles et logiciels : [CREDITS.md](CREDITS.md). Ce que l'app fait de tes données : [CONFIDENTIALITE.md](CONFIDENTIALITE.md).

L'app est gratuite et doit le rester sous cette forme : plusieurs sources interdisent un usage commercial. Tu peux l'installer et donner le fichier tel quel. Le code source n'est pas public.

## Un problème ?

[Ouvre un message](https://github.com/safisaf5/salam-app/issues) avec le modèle du téléphone, la sourate et ce que tu attendais. N'y mets pas d'enregistrement de ta voix : les messages sont publics.
