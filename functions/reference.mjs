// Référentiels partagés par les routes et l'interface.
// Découpage administratif de la Guinée : huit régions et leurs préfectures.
export const REGIONS = [
  { id: 'Boké', prefectures: ['Boké', 'Boffa', 'Gaoual', 'Koundara'] },
  { id: 'Conakry', prefectures: ['Conakry'] },
  { id: 'Faranah', prefectures: ['Faranah', 'Dabola', 'Dinguiraye', 'Kissidougou'] },
  { id: 'Kankan', prefectures: ['Kankan', 'Kérouané', 'Kouroussa', 'Mandiana', 'Siguiri'] },
  { id: 'Kindia', prefectures: ['Kindia', 'Coyah', 'Dubréka', 'Forécariah', 'Télimélé'] },
  { id: 'Labé', prefectures: ['Labé', 'Koubia', 'Lélouma', 'Mali', 'Tougué'] },
  { id: 'Mamou', prefectures: ['Mamou', 'Dalaba', 'Pita'] },
  { id: "N'Zérékoré", prefectures: ["N'Zérékoré", 'Beyla', 'Guéckédou', 'Lola', 'Macenta', 'Yomou'] },
];

// La ville de Conakry n'a pas de préfecture : elle est divisée en communes.
export const CONAKRY_CITY = 'Conakry';
export const COMMUNES = ['Kaloum', 'Dixinn', 'Matam', 'Ratoma', 'Matoto'];

// Suggestions de quartiers. Clé = préfecture, sauf pour la ville de Conakry où la clé est la commune.
// Le quartier reste une saisie libre : cette liste n'est qu'une aide à la saisie,
// complétée par les quartiers des annonces déjà publiées.
// Source des noms : annuaires statistiques de l'INS et du MATD (Guinée).
export const QUARTIERS = {
  // --- Conakry, par commune
  Kaloum: ['Almamya I', 'Almamya II', 'Boulbinet', 'Coronthie I', 'Coronthie II', 'Kouléwondy', 'Manquepas', 'Sandervalia', 'Sans Fil', 'Tombo'],
  Dixinn: ['Belle Vue École', 'Camayenne', 'Cameroun', 'Dixinn Centre I', 'Dixinn Centre II', 'Dixinn Gare', 'Dixinn Mosquée', 'Dixinn Port', 'Hafia I', 'Landréah'],
  Matam: ['Bonfi', 'Bonfi Marché', 'Bonfi Routière', 'Boussoura', 'Carrière Centre', 'Coléah Centre', 'Coléah Cité', 'Lanseboundji', 'Madina Centre', 'Mafanco'],
  Ratoma: ['Kaporo Centre', 'Kaporo Rails', 'Kipé', 'Kobaya', 'Koloma I', 'Lambanyi', 'Nongo', 'Ratoma Centre', 'Taouyah', 'Wanindara I'],
  Matoto: ['Dabompa', 'Dabondy I', 'Enta Marché', 'Gbessia Centre', 'Kissosso', 'Lansanaya', 'Matoto Centre', 'Sangoya Marché', 'Simbaya I', 'Tombolia'],

  // --- Boké
  Boké: ['Baralandé', 'Corréra', 'Dibia', 'Goreye', 'Kadiguira', 'Kougnéwadé I', 'Kougnéwadé II', 'Koulifanya', 'Tomboya', 'Yomboya'],
  Boffa: ['Almamiya I', 'Almamiya II', 'Bolondé I', 'Bolondé II', 'Domighia', 'Lonking', 'Sekhebadé', 'Thia', 'Torodoyah', 'Wèrèyah'],
  Gaoual: ['Barkèrè', 'Bassanto', 'Dandou', 'Hafia', 'Houmbaya', 'Kayan', 'Madina Kembera', 'Sinthiourou', 'Toulon'],
  Koundara: ['Athiabaly', 'Boussoura', 'Dar Es Salam', 'École', 'Hafia', 'Hamdallaye', 'Kandiada', 'Mosquée'],

  // --- Faranah
  Faranah: ['Abattoir I', 'Abattoir II', 'Aviation', 'Dandaya', 'Faranah Koura', 'Marché I', 'Marché II', 'Mosquée', 'Sirikoloni I', 'Tonkolonko I'],
  Dabola: ['Babilia', 'Baniré', 'Dabola Koro', 'Foundeng I', 'Foundeng II', 'Hamdallaye', 'Heremakono', 'Kalela', 'Kambaya', 'Tinkisso'],
  Dinguiraye: ['Ballagnoumaya', 'Bhouria', 'Kamban Ainde', 'Kamban Sabe', 'Kouroula', 'Lankon', 'Manden', 'Paradji', 'Parawol Diagui', 'Tinkisso'],
  Kissidougou: ['Dar Es Salam', 'Douninkonon', 'Ernesto', 'Farako', 'Hamdallaye', 'Kérédou', 'Madina I', 'Missira', 'Sogbé I', 'Timbo'],

  // --- Kankan
  Kankan: ['Aviation', 'Banankoroda', 'Bordo', 'Briqueterie', 'Dalako', 'Heremakono I', 'Kankan-Koura', 'Madina', 'Missira', 'Timbo'],
  Kérouané: ['Bafonro', 'Diala', 'Kamandou', "M'Balia", 'Manifadou', 'Matènèmoridou', 'Naniférédou', 'Nasser-Marché', 'Nasser-Mosquée', 'Nouny-Touré'],
  Kouroussa: ['Diaragbela 1', 'Diaragbela 2', 'Doula', 'Komoniko', 'Kouroussa Koura', 'Saman', 'Samankouda', 'Sando', 'Wassabada', 'Wassako'],
  Mandiana: ['Château', 'Hérémakonon', 'Kissidoukoura', 'Mandiana I', 'Noumoussoulou', 'Oudiala', 'Zangbèla'],
  Siguiri: ['Bananinkoro', 'Bolibana I', 'Bolibana II', 'Energie', 'Hèrèmakonon', 'Kouroudakoro I', 'Siguiri Koro I', 'Siguiri Koro II', 'Siguiri Koura I', 'Téléladji'],

  // --- Kindia
  Kindia: ['Abattoir I', 'Abattoir II', 'Banlieue', 'Cacia I', 'Cacia II', 'Condetta III', 'Dar-Es-Salam', 'Gare', 'Manquépas TP', 'Tafory-Almamiya'],
  Coyah: ['Fily I', 'Fily II', 'KM54', 'Karouba', 'Laminayah', 'Nakiry', 'Nord I', 'Nord II', 'Somayah-Centre', 'Somayah-Mosquée'],
  Dubréka: ['Ansoumanyah-Plateau', 'Baillobayah-Centre', 'Bondabon', 'Dar-Es-Salam', 'Dondolikhouré', 'Dögbéré', 'Gbéreiré', 'Kagbélén-Village', 'Kénendé', 'Kindiady'],
  Forécariah: ['Fatako I', 'Fatako II', 'Koutoumaniah', 'Madina', 'Tatagui I', 'Tatagui II'],
  Télimélé: ['Baguiré', 'Barkéré', 'Goulgoul', 'Hafia', 'Kolly', 'Mégnéré', 'Mindia', 'Missidé', 'Niabély', 'Sokoliba'],

  // --- Labé
  Labé: ['Bambaya', 'Campanya', 'Daka I', 'Daka II', 'Dongol', 'Dow-Saré', 'Fady', 'Horé-Saala', 'Kouroula', 'Madina'],
  Koubia: ['Hérico', 'Kabéléya', 'Kiri', 'Koubia I', 'Koubia II', 'Madina korbè', 'Madina-Kossi', 'Malanma', 'Missira Timbobhé', 'Moromi'],
  Lélouma: ['Diala I', 'Diala II', 'Djinkan', 'Kénéry', 'Pétel', 'Poyé', 'Sanama'],
  Mali: ['Bara', 'Bérébéré', 'Koumba', 'Mali I', 'Mali II', 'Mali III', 'Mali-Missidé', 'Mali-Mosqué', 'Pakaya', 'Wanwan'],
  Tougué: ['Ballama', 'Bolet', 'Ganfata', 'Kalanka', 'Kégna', 'Kéléla', 'Pandjé-Fello', 'Tougué I', 'Tougué II', 'Woulinko'],

  // --- Mamou
  Mamou: ['Abattoir I', 'Abattoir II', 'Almamya-Mosquée', 'Boulbinet', 'Horé-Mamou', 'Kimbely I', 'Loppet I', 'Madina-Mosquée', 'Petel I', 'Sèrè'],
  Dalaba: ['Dalaba-Missidé', 'Dar-es-Salam', 'Diaguissa', 'Kollaguel', 'Pellel-Yéro', 'Sily', 'Tangama'],
  Pita: ['Bendougou', 'Dow-Sarè', 'Guémé I', 'Guémé II', 'Hafia', 'Ley-Sarè', 'Marché I', 'Marché II', 'Missira', 'Salloubhè'],

  // --- N'Zérékoré
  "N'Zérékoré": ['Belle-vue', 'Commercial', 'Dorota I', 'Dorota II', 'Gonia I', 'Horoya I', 'Koléyéba', 'Mohomou', 'Sokoura I', 'Wéssoua'],
  Beyla: ['Banankoro', 'Boiro', 'Dabadou', 'Diakolidou-Sobakono', 'Diakolidou-Tinikan', 'Kéèmèbourama', 'Kissidou', "M'Balia", 'Mougnèdou', 'Samory-Toure'],
  Guéckédou: ['Baladou', 'Farako', 'Gnalenko', 'Guéckedou-Lélé', 'Herèmakonon', 'Madina', 'Missira', 'Nongolo', 'Sandia', 'Yendènin'],
  Lola: ['Flayapo', 'Gotekoly', 'Homiakoly I', 'Kpelekoly', 'Maghan-Mo', 'Tighen-mo I', 'Tieta', 'Tokpanata', 'Woroyapo', 'Zougoueta I'],
  Macenta: ['Bamala', 'Banize', 'Bowa I', 'Bouzié', 'Fassankoni', 'Hermakono I', 'Kamandou-Cité', 'Kolakodou', 'Macenta-Koura', 'Madina'],
  Yomou: ['Gbamou', 'Gbokomèy', 'Kolipilita', 'Komou', 'Kpaolé', 'Kwalakoly'],
};

export function prefecturesOf(region) {
  const entry = REGIONS.find((item) => item.id === region);
  return entry ? entry.prefectures : [];
}

export const PROPERTY_TYPES = [
  { id: 'studio', label: 'Studio' },
  { id: 'appartement', label: 'Appartement' },
  { id: 'villa', label: 'Villa' },
  { id: 'maison', label: 'Maison' },
  { id: 'chambre', label: 'Chambre seule' },
];

export const ROLES = ['locataire', 'proprietaire', 'agence', 'admin'];
export const PUBLIC_ROLES = ['locataire', 'proprietaire', 'agence'];

export const LISTING_STATUSES = ['pending', 'published', 'rejected', 'removed'];
export const VISIT_STATUSES = ['pending', 'accepted', 'declined', 'cancelled'];

export const MAX_PHOTOS_PER_LISTING = 8;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const SIGNED_URL_SECONDS = 3600;

export const SEARCH_FETCH_LIMIT = 500;
export const ADMIN_FETCH_LIMIT = 2000;

// Minuscules sans accents ni espaces superflus : comparaisons de recherche tolérantes.
export function fold(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
