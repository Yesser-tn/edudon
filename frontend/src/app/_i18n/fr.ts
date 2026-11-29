/** French: the reference language. Every key must exist here. */
import { APP_FR } from './app.fr';

export const FR = {
  ...APP_FR,
  common: {
    appTitle: 'EduDon — Dons de fournitures scolaires',
    cancel: 'Annuler', confirm: 'Confirmer', close: 'Fermer', delete: 'Supprimer', open: 'Ouvrir',
    loading: 'Chargement…', back: 'Retour', next: 'Suivant', save: 'Enregistrer', email: 'Email',
    password: 'Mot de passe', required: 'obligatoire', or: 'ou',
    clearSearch: 'Effacer la recherche', refresh: 'Actualiser', send: 'Envoyer', showPassword: 'Afficher ou masquer le mot de passe',
    gridView: 'Affichage en grille', listView: 'Affichage en liste', photoOf: 'Photo : {name}', openPhotos: 'Voir les photos', moreOptions: "Plus d'options"
  },
  time: {
    now: "à l'instant", min: 'il y a {n} min', hour: 'il y a {n} h', yesterday: 'hier', day: 'il y a {n} j',
    today: "Aujourd'hui", yesterdayCap: 'Hier', thisWeek: 'Cette semaine', older: 'Plus ancien'
  },
  menu: {
    title: 'Menu principal', give: 'Donner', receive: 'Recevoir', menu: 'Menu', account: 'Mon compte',
    dashboard: 'Tableau de bord', publish: 'Publier un don', myDons: 'Mes dons', received: 'Demandes reçues',
    needs: 'Besoins à satisfaire', messages: 'Messages', find: 'Trouver un article', myRequests: 'Mes demandes',
    expressNeed: 'Demander un article', expressNeedHint: 'Un article introuvable ?', home: 'Accueil',
    notifications: 'Notifications', profile: 'Mon profil', logout: 'Déconnexion',
    iGive: 'Je donne', iReceive: 'Je reçois', chooseSpace: 'Choisir votre espace',
    spaceHelp: 'Vous souhaitez offrir des fournitures ou en recevoir ? Choisissez votre espace, vous pourrez en changer à tout moment.',
    donorSpace: 'Espace donateur', familySpace: 'Espace bénéficiaire', welcome: 'Bienvenue',
    switchError: "Impossible de changer d'espace"
  },
  nav: {
    openMenu: 'Ouvrir le menu', language: 'Langue',
    roleAdmin: 'Admin', roleDonor: 'Donateur', roleFamily: 'Bénéficiaire', roleUser: 'Utilisateur'
  },
  notif: {
    title: 'Notifications', upToDate: 'Vous êtes à jour',
    unread: { one: '{n} non lue', other: '{n} non lues' },
    markAll: 'Tout marquer comme lu', markOne: 'Marquer comme lue', seeAll: 'Voir toutes les notifications',
    emptyTitle: 'Aucune notification', emptyText: 'Les nouvelles demandes, remises et remerciements apparaîtront ici.',
    allRead: 'Tout est lu', allReadText: 'Vous avez pris connaissance de toutes vos notifications.',
    tabAll: 'Toutes', tabUnread: 'Non lues', unreadDot: 'Non lue', deleteOne: 'Supprimer la notification',
    type: {
      DEMANDE: 'Nouvelle demande', ACCEPTEE: 'Demande acceptée', REFUSEE: 'Demande clôturée', REMISE: 'Remise',
      MERCI: 'Remerciement', MATCH: 'Article pour vous', DISPONIBILITE: 'À confirmer', MODERATION: 'Modération',
      INFO: 'Information'
    }
  },
  gov: {
    Tunis: 'Tunis', Ariana: 'Ariana', 'Ben Arous': 'Ben Arous', Manouba: 'Manouba', Nabeul: 'Nabeul',
    Zaghouan: 'Zaghouan', Bizerte: 'Bizerte', 'Béja': 'Béja', Jendouba: 'Jendouba', Kef: 'Le Kef', Siliana: 'Siliana',
    Sousse: 'Sousse', Monastir: 'Monastir', Mahdia: 'Mahdia', Sfax: 'Sfax', Kairouan: 'Kairouan',
    Kasserine: 'Kasserine', 'Sidi Bouzid': 'Sidi Bouzid', 'Gabès': 'Gabès', Medenine: 'Médenine',
    'Le Kef': 'Le Kef', 'Médenine': 'Médenine', 'Kébili': 'Kébili',
    Tataouine: 'Tataouine', Gafsa: 'Gafsa', Tozeur: 'Tozeur', Kebili: 'Kébili'
  },
  home: {
    nav: { home: 'Accueil', features: 'Fonctionnalités', how: 'Comment ça marche', contact: 'Contact', login: 'Connexion', signup: 'Inscription' },
    hero: {
      badge: 'Plateforme de don scolaire solidaire',
      title1: 'Chaque fourniture scolaire peut', title2: 'changer une rentrée',
      text: 'EduDon met en relation les donateurs et les personnes qui en ont besoin, élèves, étudiants ou parents. Une plateforme simple et gratuite, portée par une communauté attentive, pour que chaque don arrive vraiment à ceux qui en ont besoin.',
      cta: 'Faire un don', discover: 'Découvrir la plateforme',
      trust1: 'Gratuit, sans argent', trust2: 'Modération communautaire', trust3: 'Communauté active',
      cardName: 'Ahmed B.', cardRole: 'Donateur actif', cardBadge: 'Membre',
      cardItem: 'Kit scolaire complet', cardItemMeta: 'Publié avec 4 photos · Remis en main propre',
      rate: '{n} % des dons déjà remis',
      chipHandover: 'Remise confirmée', chipHandoverSub: 'Par les deux personnes',
      chipMessage: 'Nouveau message', chipMessageSub: 'Merci infiniment !',
      newThisMonth: { one: '1 nouveau don ce mois-ci', other: '+{n} nouveaux dons ce mois-ci' }
    },
    stats: {
      eyebrow: 'Impact réel', title: 'Des chiffres qui parlent',
      offered: 'Articles proposés', handovers: 'Remises confirmées', families: 'Personnes aidées', members: 'Membres de la communauté',
      thisMonth: '+{n} ce mois-ci', confirmedBoth: 'Confirmées par les deux parties',
      thanksTo: { one: 'grâce à {n} donateur', other: 'grâce à {n} donateurs' },
      membersSub: 'Donateurs et bénéficiaires',
      live: 'En ce moment sur EduDon',
      liveHandover: '« {article} » a trouvé preneur', liveHandoverAt: '« {article} » a trouvé preneur à {region}',
      liveNew: 'Nouveau don : « {article} »', liveNewAt: 'Nouveau don : « {article} » à {region}',
      empty: "La plateforme vient d'ouvrir : le premier don pourrait être le vôtre."
    },
    trust: {
      eyebrow: 'Confiance et sécurité', title: 'Une communauté qui veille sur chaque don',
      text: 'Publier est immédiat, et chaque membre peut nous alerter si quelque chose ne va pas. Simple pour les donateurs, rassurant pour ceux qui reçoivent.',
      photos: 'Photos réelles', photosText: "Jusqu'à cinq photos par don : on voit l'article sous tous les angles avant de le demander.", photosTag: "Jusqu'à 5 photos",
      instant: 'Publication immédiate', instantText: 'Votre don est visible dès que vous le publiez, sans attendre de validation.', instantTag: 'En ligne en un clic',
      report: 'Signalement par les membres', reportText: 'Un don semble douteux ? Chacun peut le signaler. À partir de trois signalements, il est masqué automatiquement.', reportTag: 'Modération communautaire',
      handover: 'Remise confirmée', handoverText: 'Le donateur et le bénéficiaire confirment la remise : chaque don est suivi jusqu\'au bout, en toute transparence.', handoverTag: 'Suivi de bout en bout',
      howEyebrow: 'Concrètement', howTitle: 'Comment fonctionne la modération ?',
      howText: "Chaque signalement indique un motif : photo trompeuse, article non scolaire, contenu inapproprié ou arnaque. Au troisième signalement, le don est retiré de la recherche et notre équipe décide de le remettre en ligne ou de le supprimer.",
      step1: 'Premier signalement', step2: 'Deuxième signalement', step3: "Don masqué, vérification par l'équipe"
    },
    steps: {
      eyebrow: 'Processus simplifié', title: 'Comment ça marche ?',
      text: "De la publication d'un don jusqu'à sa remise, tout est guidé, sécurisé et transparent.",
      s1: 'Publication du don', s1Text: 'Le donateur publie son don avec photos et description.',
      s2: 'Mise en ligne immédiate', s2Text: 'Votre don est visible tout de suite par les personnes de votre région.',
      s3: 'Réception des demandes', s3Text: 'Élèves, étudiants et parents consultent les dons et envoient leur demande.',
      s4: 'Accord du donateur', s4Text: 'Le donateur choisit une personne et organise la remise avec elle dans la messagerie.',
      s5: 'Messagerie intégrée', s5Text: 'Donateur et bénéficiaire conviennent du lieu et du moment de la remise.'
    },
    features: {
      eyebrow: 'Fonctionnalités', title: 'Tout ce dont vous avez besoin',
      text: 'Des outils simples pour accompagner chaque étape, de la publication à la remise.',
      f1: 'Gestion des dons', f1Text: "Publiez, modifiez et suivez vos dons. Un tableau de bord montre l'état de chacun.", f1Tags: 'Publier · Modifier · Suivre',
      f2: "Demandes d'aide", f2Text: 'On demande un article précis ou on exprime un besoin, et on est prévenu dès qu\'un don correspond.', f2Tags: 'Demander · Suivre · Être prévenu',
      f3: 'Messagerie', f3Text: "Un espace d'échange entre donateur et bénéficiaire, avec accusé de lecture, pour organiser la remise.", f3Tags: 'Direct · Privé · Historique',
      f4: 'Notifications', f4Text: 'Restez informé à chaque étape : demandes, remises, remerciements, par notification et par email.', f4Tags: 'Application · Email',
      f5: 'Tableau de bord', f5Text: 'Retrouvez vos dons, vos demandes, vos conversations et les mots de remerciement reçus.', f5Tags: 'Suivi · Historique',
      f6: 'Administration', f6Text: "L'équipe gère les comptes, les catégories et traite les signalements de la communauté.", f6Tags: 'Modération · Contrôle'
    },
    mercis: {
      eyebrow: 'Mots de remerciement', title: 'Ce que les bénéficiaires écrivent aux donateurs',
      text: "De vrais messages laissés après une remise, partagés avec l'accord de leurs auteurs et sans leur nom.",
      family: 'Un bénéficiaire', familyFrom: 'Un bénéficiaire de {region}', received: 'A reçu « {article} »', beneficiary: 'Bénéficiaire'
    },
    cta: {
      title: 'Rejoignez la communauté EduDon',
      text: 'Que vous souhaitiez donner ou trouver des fournitures scolaires, EduDon vous accompagne à chaque étape. Gratuit et simple.',
      create: 'Créer un compte gratuitement', login: "J'ai déjà un compte", note: 'Gratuit, sans argent échangé · Inscription en 2 minutes'
    },
    footer: {
      tagline: "Relier donateurs, élèves et étudiants pour un accès plus équitable à l'éducation en Tunisie.",
      platform: 'Plateforme', browse: 'Parcourir les dons', ask: 'Demander un article', become: 'Devenir donateur', login: 'Se connecter',
      about: 'À propos', mission: 'Notre mission', tech: 'Technologies utilisées', privacy: 'Confidentialité',
      contact: 'Contact', city: 'Gabès, Tunisie', rights: '© 2026 EduDon'
    }
  },
  auth: {
    brand: 'Plateforme de dons scolaires',
    quote: "« L'éducation est l'arme la plus puissante pour changer le monde. »", quoteBy: '— Nelson Mandela',
    login: {
      heroTitle1: 'Ensemble,', heroTitle2: 'donnons un avenir', heroTitle3: 'meilleur',
      heroText: 'Rejoignez notre communauté et aidez les élèves tunisiens à réaliser leurs rêves.',
      title: 'Connexion', subtitle: 'Bienvenue ! Connectez-vous à votre compte.', forgot: 'Mot de passe oublié ?',
      submit: 'Se connecter', noAccount: 'Pas encore de compte ?', signup: "S'inscrire",
      unreachable: 'Le serveur est injoignable pour le moment. Réessayez dans un instant.', invalid: 'Email ou mot de passe incorrect'
    },
    register: {
      heroTitle1: 'Rejoignez', heroTitle2: 'la communauté', heroTitle3: 'EduDon',
      heroText: 'Créez votre compte et commencez à faire la différence dans la vie des élèves tunisiens.',
      stepIdentity: 'Identité', stepSecurity: 'Sécurité',
      who: 'Qui êtes-vous ?', step1: 'Étape 1 sur 2 — Informations personnelles',
      lastName: 'Nom', firstName: 'Prénom', region: 'Région', chooseRegion: 'Sélectionnez votre région',
      phone: 'Téléphone', birth: 'Date de naissance', lastNamePh: 'Votre nom', firstNamePh: 'Votre prénom', phonePh: 'Ex : 55 123 456',
      secure: 'Sécurisez votre compte', step2: 'Étape 2 sur 2 — Identifiants de connexion',
      c8: '8+ caractères', cUpper: 'Majuscule', cDigit: 'Chiffre', cSymbol: 'Symbole',
      create: 'Créer mon compte', already: 'Déjà un compte ?', login: 'Se connecter',
      fillAll: 'Veuillez remplir tous les champs', phone8: 'Le numéro de téléphone doit contenir 8 chiffres',
      genericError: 'Une erreur est survenue. Veuillez réessayer.',
      strength: { weak: 'Faible', medium: 'Moyen', good: 'Bon', strong: 'Fort' }
    }
  }
};
