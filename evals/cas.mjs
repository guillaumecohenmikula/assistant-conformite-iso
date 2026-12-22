// Verite terrain : question -> document qui doit remonter.
// "facile" reprend les mots du document ; "difficile" les evite ou ouvre sur un document voisin.
// "controle" : meme esprit que "difficile", ecrites avant d'essayer les ameliorations et jamais
// utilisees pour les choisir. C'est ce niveau qui dit si un gain est reel.
export const CAS = [
  { niveau: "facile", question: "comment sont sauvegardees les donnees ?", attendu: "PRO-SAU-009" },
  { niveau: "facile", question: "protection des donnees personnelles et RGPD", attendu: "PRO-RGPD-003" },
  { niveau: "facile", question: "que faire en cas d'incident de securite informatique ?", attendu: "PRO-INC-008" },
  { niveau: "facile", question: "comment se passe le recrutement ?", attendu: "PRO-REC-011" },
  { niveau: "facile", question: "quelles sont les regles du teletravail ?", attendu: "DIR-TT-013" },
  { niveau: "facile", question: "comment classer les informations selon leur sensibilite ?", attendu: "POL-CLA-017" },
  { niveau: "facile", question: "accueil et integration d'un nouvel arrivant", attendu: "GUI-ONB-012" },
  { niveau: "facile", question: "gestion des ecarts et des non-conformites", attendu: "PRO-NC-016" },
  { niveau: "difficile", question: "le batiment a brule, ou est-ce qu'on travaille demain ?", attendu: "PLA-CONT-005" },
  { niveau: "difficile", question: "j'ai recu un mail louche et j'ai clique dessus", attendu: "PRO-INC-008" },
  { niveau: "difficile", question: "un ancien client veut qu'on efface tout ce qu'on sait sur lui", attendu: "PRO-RGPD-003" },
  { niveau: "difficile", question: "mon patron peut-il m'appeler a 22h ?", attendu: "DIR-TT-013" },
  { niveau: "difficile", question: "un collegue a change de poste, peut-il encore ouvrir ses anciens dossiers ?", attendu: "LIS-ACC-010" },
  { niveau: "difficile", question: "a partir de quel montant faut-il mettre plusieurs prestataires en concurrence ?", attendu: "PRO-ACH-004" },
  { niveau: "difficile", question: "ou jeter les produits chimiques ?", attendu: "MAN-HSE-006" },
  { niveau: "difficile", question: "qu'est-ce que les dirigeants doivent examiner chaque annee ?", attendu: "PRO-REV-018" },
  { niveau: "controle", question: "mon disque dur est mort, je peux recuperer mes fichiers ?", attendu: "PRO-SAU-009" },
  { niveau: "controle", question: "je commence lundi, qui me donne mon ordinateur ?", attendu: "GUI-ONB-012" },
  { niveau: "controle", question: "ai-je le droit d'envoyer ce fichier a quelqu'un d'exterieur ?", attendu: "POL-CLA-017" },
  { niveau: "controle", question: "l'auditeur a releve un probleme, qui doit le corriger et comment ?", attendu: "PRO-NC-016" },
  { niveau: "controle", question: "comment garantir qu'un candidat n'est pas ecarte a cause de son age ?", attendu: "PRO-REC-011" },
  { niveau: "controle", question: "combien peut-on depenser cette annee pour faire monter les equipes en competence ?", attendu: "PLA-FOR-014" },
  { niveau: "controle", question: "qu'est-ce qui pourrait mal tourner dans l'entreprise, et avec quelle gravite ?", attendu: "CAR-RIS-015" },
  { niveau: "controle", question: "quel document presente l'organisation de notre demarche qualite ?", attendu: "PRO-QSE-001" },
];
