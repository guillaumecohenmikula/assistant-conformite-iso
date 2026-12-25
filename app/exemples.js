// Réponses écrites par « npm run exemples » : seules les questions se modifient à la main.
export const DATE_EXEMPLES = "2026-12-25";
export const EXEMPLES = [
  {
    "question": "J'ai reçu un mail louche et j'ai cliqué dessus, que faire ?",
    "methode": "sens",
    "sources": [
      "PRO-INC-008",
      "PRO-RGPD-003",
      "POL-CLA-017"
    ],
    "couverture": "partielle",
    "reponse": "Tu as potentiellement affaire à un incident de sécurité de l'information. Le registre qualité traite cette situation dans PRO-INC-008, qui couvre le traitement des incidents : détection, qualification, escalade, confinement et retour d'expérience, en précisant les rôles de la cellule de crise et les délais de notification.\n\nCependant, le résumé disponible ne détaille pas les étapes concrètes à suivre dans ton cas spécifique. Tu dois consulter le document complet PRO-INC-008 pour connaître les actions à mener et les interlocuteurs à contacter immédiatement.",
    "citations": [
      {
        "code": "PRO-INC-008",
        "extrait": "Traitement des incidents de sécurité de l'information : détection, qualification, escalade, confinement et retour d'expérience. Précise les rôles de la cellule de crise et les délais de notification."
      }
    ]
  },
  {
    "question": "Mon patron peut-il m'appeler à 22h ?",
    "methode": "sens",
    "sources": [
      "DIR-TT-013",
      "LIS-ACC-010",
      "PLA-CONT-005"
    ],
    "couverture": "partielle",
    "reponse": "Le registre qualité traite du droit à la déconnexion dans DIR-TT-013. Cette directive couvre les conditions d'exercice du travail à distance, dont le temps de travail et le droit à la déconnexion. Cependant, le résumé n'en détaille pas les règles précises concernant les horaires d'appel autorisés. Tu dois consulter le document complet DIR-TT-013 pour connaître les règles exactes.",
    "citations": [
      {
        "code": "DIR-TT-013",
        "extrait": "Conditions d'exercice du travail à distance : éligibilité, équipements fournis, sécurité des connexions, temps de travail et droit à la déconnexion."
      }
    ]
  },
  {
    "question": "Le bâtiment a brûlé, où est-ce qu'on travaille demain ?",
    "methode": "sens",
    "sources": [
      "PLA-CONT-005",
      "MAN-HSE-006",
      "GUI-ONB-012"
    ],
    "couverture": "partielle",
    "reponse": "Le registre traite de cette situation à travers PLA-CONT-005, qui couvre la reprise après un incident majeur. Ce document identifie les sites de repli et décrit les procédures de bascule en cas de sinistre.\n\nCependant, le résumé ne donne pas les détails spécifiques : où exactement tu travailleras demain, les coordonnées des sites de repli ou les modalités d'activation. Tu dois consulter le document complet PLA-CONT-005 pour connaître les informations précises relatives à ton site et ta fonction.",
    "citations": [
      {
        "code": "PLA-CONT-005",
        "extrait": "Dispositif de reprise après un incident majeur. Identifie les activités critiques, les délais de reprise cibles, les sites de repli et les procédures de bascule en cas de sinistre."
      }
    ]
  },
  {
    "question": "Combien de jours de congés payés ai-je ?",
    "methode": "sens",
    "sources": [
      "DIR-TT-013",
      "LIS-ACC-010",
      "PRO-RGPD-003"
    ],
    "couverture": "absente",
    "reponse": "Le registre qualité n'en parle pas. Les documents disponibles traitent du télétravail (DIR-TT-013), des habilitations d'accès (LIS-ACC-010) et de la protection des données (PRO-RGPD-003). La gestion des congés payés n'est pas couverte par ces éléments du registre.",
    "citations": []
  }
];
